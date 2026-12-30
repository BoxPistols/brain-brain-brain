/**
 * サーバーのAPIキーを使うリクエスト（Freeモード）の制限
 *
 * 中継は公開URLなので、画面を通さない呼び出しも届く。モデル・出力量・入力量・項目を
 * ここで決め直し、画面が使わない使い方は受け付けない。
 */
export const FREE_MODELS = ['gpt-6-luna'] as const;

/** 画面が送る最大値（FREE_DEPTH の Deep）に合わせる */
export const FREE_MAX_OUTPUT_TOKENS = 24_000;

/** 会話履歴（MAX_HIST）+ システム指示 + 今回の質問が収まる件数 */
export const FREE_MAX_MESSAGES = 16;

export const FREE_MAX_INPUT_CHARS = 120_000;

const ROLES = ['system', 'user', 'assistant'];

type Message = { role: string; content: string };

export type LimitResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; status: 400 | 403 | 413; error: string };

const isMessage = (m: unknown): m is Message => {
  if (typeof m !== 'object' || m === null) return false;
  const { role, content } = m as Record<string, unknown>;
  return typeof role === 'string' && ROLES.includes(role) && typeof content === 'string';
};

/** 許可した項目だけでリクエストを組み直す。通せないものは理由を返す */
export function limitFreeRequest(input: unknown): LimitResult {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, status: 400, error: 'リクエストの形式が正しくありません。' };
  }
  const req = input as Record<string, unknown>;

  if (!FREE_MODELS.some((m) => m === req.model)) {
    return {
      ok: false,
      status: 403,
      error: 'このモデルを使うには、設定からご自身のAPIキーを入力してください。',
    };
  }

  const messages = req.messages;
  if (
    !Array.isArray(messages) ||
    messages.length === 0 ||
    messages.length > FREE_MAX_MESSAGES ||
    !messages.every(isMessage)
  ) {
    return { ok: false, status: 400, error: 'リクエストの形式が正しくありません。' };
  }

  const chars = messages.reduce((n, m) => n + m.content.length, 0);
  if (chars > FREE_MAX_INPUT_CHARS) {
    return {
      ok: false,
      status: 413,
      error: '入力が長すぎます。課題や状況の説明を短くしてから、もう一度お試しください。',
    };
  }

  const requested = Number(req.max_completion_tokens);
  const maxTokens =
    Number.isFinite(requested) && requested > 0
      ? Math.min(Math.floor(requested), FREE_MAX_OUTPUT_TOKENS)
      : FREE_MAX_OUTPUT_TOKENS;
  const format = req.response_format as { type?: unknown } | undefined;

  return {
    ok: true,
    body: {
      model: req.model,
      messages: messages.map(({ role, content }) => ({ role, content })),
      max_completion_tokens: Math.max(1, maxTokens),
      ...(format?.type === 'json_object' ? { response_format: { type: 'json_object' } } : {}),
    },
  };
}
