import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { callAI, DEFAULT_MODEL_ID } from '../constants/models';

const load = () => import('../../api/_rateLimit');
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });

/** Upstash の代わり。INCR の回数だけを持つ */
const fakeStore = () => {
  const counts = new Map<string, number>();
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const key = JSON.parse(init.body as string)[0][1] as string;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return json([{ result: counts.get(key) }, { result: 1 }]);
  });
  return { counts, fetchMock };
};

const useStore = () => {
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://store.example');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'dummy');
};

let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T10:00:00+09:00') });
  for (const k of ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) vi.stubEnv(k, '');
  for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN']) vi.stubEnv(k, '');
  vi.stubEnv('RATE_LIMIT_PERSON', '2');
  vi.stubEnv('RATE_LIMIT_GLOBAL', '5');
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const logs = () => warn.mock.calls.map((c: unknown[]) => String(c[0]));

describe('consumeQuota', () => {
  it('1人ごとの上限で止め、日本時間の0時に戻す', async () => {
    const { consumeQuota } = await load();
    expect(await consumeQuota('192.0.2.1')).toMatchObject({ allowed: true, remaining: 1 });
    await consumeQuota('192.0.2.1');
    const over = await consumeQuota('192.0.2.1');
    expect(over).toMatchObject({ allowed: false, reason: 'person_limit', remaining: 0 });
    expect(new Date(over.resetAt).toISOString()).toBe('2026-12-31T15:00:00.000Z');
    expect((await consumeQuota('192.0.2.2')).allowed).toBe(true);

    vi.setSystemTime(new Date('2027-01-01T00:00:00+09:00'));
    expect((await consumeQuota('192.0.2.1')).allowed).toBe(true);
  });

  it('人が違っても、合計の上限で止める。止めた人の分は合計に入れない', async () => {
    const { consumeQuota } = await load();
    for (let i = 0; i < 6; i++) await consumeQuota('192.0.2.1'); // 合計に入るのは2回
    for (const ip of ['192.0.2.2', '192.0.2.3', '192.0.2.4']) {
      expect((await consumeQuota(ip)).allowed).toBe(true);
    }
    expect(await consumeQuota('192.0.2.5')).toMatchObject({
      allowed: false,
      reason: 'global_limit',
    });
  });

  it('上限到達を1回だけ記録し、IPアドレスは書かない', async () => {
    const { consumeQuota } = await load();
    for (let i = 0; i < 6; i++) await consumeQuota('192.0.2.1');
    expect(logs().filter((l: string) => l.includes('person_limit'))).toHaveLength(1);
    for (let i = 2; i < 9; i++) await consumeQuota(`192.0.2.${i}`);
    expect(logs().filter((l: string) => l.includes('global_80percent'))).toHaveLength(1);
    expect(logs().filter((l: string) => l.includes('global_limit'))).toHaveLength(1);
    expect(logs().join()).not.toContain('192.0.2');
  });

  it('共有の保存先があれば、サーバーが入れ替わっても続きから数える', async () => {
    useStore();
    const { counts, fetchMock } = fakeStore();
    vi.stubGlobal('fetch', fetchMock);
    await (await load()).consumeQuota('192.0.2.1');
    vi.resetModules();
    await (await load()).consumeQuota('192.0.2.1');
    vi.resetModules();
    expect((await (await load()).consumeQuota('192.0.2.1')).reason).toBe('person_limit');
    expect([...counts.keys()].join()).not.toContain('192.0.2.1');
  });

  it('保存先につながらなくても、制限なしにはしない', async () => {
    useStore();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 500)),
    );
    const { consumeQuota } = await load();
    await consumeQuota('192.0.2.1');
    await consumeQuota('192.0.2.1');
    expect((await consumeQuota('192.0.2.1')).reason).toBe('person_limit');
    expect(error).toHaveBeenCalled();
  });

  it('IPv6は同じ回線を1人と数える', async () => {
    const { normalizeIp } = await load();
    expect(normalizeIp('2001:db8:0:1::1')).toBe(normalizeIp('2001:0db8:0000:0001:ffff::2'));
    expect(normalizeIp('2001:db8:0:1::1')).not.toBe(normalizeIp('2001:db8:0:2::1'));
    expect(normalizeIp('::ffff:192.0.2.1')).toBe('192.0.2.1');
  });
});

describe('/api/openai', () => {
  const call = async (headers: Record<string, string> = {}) => {
    const { default: handler } = await import('../../api/openai');
    const out = { status: 0, body: {} as unknown, headers: {} as Record<string, string> };
    const res = {
      setHeader: (k: string, v: string) => (out.headers[k] = v),
      status: (s: number) => ((out.status = s), res),
      json: (b: unknown) => ((out.body = b), res),
    };
    const req = {
      method: 'POST',
      headers: { 'x-forwarded-for': '192.0.2.9', ...headers },
      body: { model: DEFAULT_MODEL_ID, messages: [{ role: 'user', content: 'hi' }] },
    };
    await handler(req as unknown as VercelRequest, res as unknown as VercelResponse);
    return out;
  };

  it('上限後はOpenAIへ送らず、理由と待ち時間を返す。自分のキーなら通す', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'dummy');
    const upstream = vi.fn(async () => json({ choices: [] }));
    vi.stubGlobal('fetch', upstream);
    expect((await call()).headers['X-RateLimit-Remaining']).toBe('1');
    await call();
    const over = await call();
    expect(over).toMatchObject({ status: 429, body: { code: 'person_limit' } });
    expect(over.headers['Retry-After']).toBe(String(14 * 60 * 60));
    expect(upstream).toHaveBeenCalledTimes(2);
    expect((await call({ 'x-api-key': 'sk-dummy' })).status).toBe(200);
  });
});

describe('画面に出す文', () => {
  const messageFor = async (body: unknown) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(body, 429)),
    );
    return callAI(DEFAULT_MODEL_ID, [{ role: 'user', content: 'hi' }]).catch(
      (e: Error) => e.message,
    );
  };

  it('1日の上限、予算切れ、一時的な混雑を区別する', async () => {
    const { LIMIT_MESSAGES } = await load();
    expect(await messageFor({ error: LIMIT_MESSAGES.person_limit, code: 'person_limit' })).toBe(
      LIMIT_MESSAGES.person_limit,
    );
    expect(await messageFor({ error: { code: 'insufficient_quota', message: 'x' } })).toContain(
      '予算を使い切った',
    );
    expect(await messageFor({ error: { code: 'rate_limit_exceeded' } })).toContain('1分ほど');
  });
});
