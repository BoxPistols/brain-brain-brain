import { createHmac } from 'node:crypto';

/**
 * 共用APIキーの回数制限（Freeモード）
 *
 * 1人ごとの上限と、全員合計の上限の2段で数える。日付が変わる（日本時間0時）と0に戻る。
 * Upstash Redis があれば全サーバー共通で数え、無い・つながらないときはサーバーのメモリで数える。
 * メモリの回数はサーバーごとに分かれ、起動し直すと消えるため、正確な上限にはならない。
 */
const readLimit = (raw: string | undefined, fallback: number): number => {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

const DAY_MS = 24 * 60 * 60_000;
const JST_MS = 9 * 60 * 60_000;
const STORE_TIMEOUT_MS = 1_500;

export type LimitReason = 'person_limit' | 'global_limit';

export interface QuotaResult {
  allowed: boolean;
  reason?: LimitReason;
  limit: number;
  remaining: number;
  resetAt: number;
}

/** 日本時間の日付と、次の0時 */
const today = (now: number) => {
  const day = Math.floor((now + JST_MS) / DAY_MS);
  return { day, resetAt: (day + 1) * DAY_MS - JST_MS };
};

/**
 * 数える単位にそろえる。IPv6は1回線に /64 が割り当てられるため、
 * 末尾を変えただけで別の人と数えないよう先頭64ビットに丸める
 */
export const normalizeIp = (raw: string): string => {
  const ip = raw.trim().toLowerCase();
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(zeros).fill('0'), ...right]
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ''))
    .join(':');
};

const storeConfig = () => {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
};

/** 1を足した後の回数を返す */
type Increment = (key: string, resetAt: number) => Promise<number>;

const memory = new Map<string, { count: number; resetAt: number }>();

const incrementMemory: Increment = async (key, resetAt) => {
  const now = Date.now();
  for (const [k, v] of memory) if (now >= v.resetAt) memory.delete(k);
  const count = (memory.get(key)?.count ?? 0) + 1;
  memory.set(key, { count, resetAt });
  return count;
};

const incrementStore =
  ({ url, token }: { url: string; token: string }): Increment =>
  async (key, resetAt) => {
    const res = await fetch(`${url}/multi-exec`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify([
        ['INCR', key],
        ['PEXPIREAT', key, resetAt],
      ]),
      signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`status=${res.status}`);
    const count = Number((await res.json())?.[0]?.result);
    if (!Number.isInteger(count)) throw new Error('unexpected response');
    return count;
  };

let warnedNoStore = false;

/** 1回分を数え、使ってよいかを返す */
export async function consumeQuota(rawIp: string): Promise<QuotaResult> {
  const limit = readLimit(process.env.RATE_LIMIT_PERSON, 50);
  const globalLimit = readLimit(process.env.RATE_LIMIT_GLOBAL, 300);
  const { day, resetAt } = today(Date.now());

  const config = storeConfig();
  if (!config && !warnedNoStore) {
    warnedNoStore = true;
    console.warn('[rate-limit] 共有の保存先が未設定のため、サーバーごとに数えています');
  }

  // 保存先にはIPアドレスを残さず、元に戻せない値で数える
  const person = config
    ? createHmac('sha256', config.token).update(normalizeIp(rawIp)).digest('hex').slice(0, 32)
    : normalizeIp(rawIp);

  const shared = config && incrementStore(config);
  const increment: Increment = async (key, reset) => {
    if (!shared) return incrementMemory(key, reset);
    try {
      return await shared(key, reset);
    } catch (e) {
      console.error(
        `[rate-limit] 保存先につながらず、サーバーごとに数えます: ${e instanceof Error ? e.message : String(e)}`,
      );
      return incrementMemory(key, reset);
    }
  };

  const used = await increment(`brain:rl:${day}:p:${person}`, resetAt);
  const base = { limit, remaining: Math.max(0, limit - used), resetAt };
  if (used > limit) {
    // 上限を超えた最初の1回だけ記録する（IPアドレスは書かない）
    if (used === limit + 1) console.warn(`[rate-limit] person_limit limit=${limit}`);
    return { ...base, allowed: false, reason: 'person_limit' };
  }

  // 1人ごとの上限を通ったものだけを合計に数える
  const total = await increment(`brain:rl:${day}:all`, resetAt);
  if (total === Math.ceil(globalLimit * 0.8)) {
    console.warn(`[rate-limit] global_80percent total=${total} limit=${globalLimit}`);
  }
  if (total > globalLimit) {
    if (total === globalLimit + 1) console.warn(`[rate-limit] global_limit limit=${globalLimit}`);
    return { ...base, allowed: false, reason: 'global_limit' };
  }
  return { ...base, allowed: true };
}

export const LIMIT_MESSAGES: Record<LimitReason, string> = {
  person_limit:
    '今日の無料枠を使い切りました。日本時間の0時に戻ります。続けて使う場合は、設定からご自身のAPIキーを入力してください。',
  global_limit:
    '今日の無料枠は、利用者全体の上限に達しました。日本時間の0時に戻ります。続けて使う場合は、設定からご自身のAPIキーを入力してください。',
};
