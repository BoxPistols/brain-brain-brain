import { describe, it, expect } from 'vitest';
import {
  FREE_MAX_INPUT_CHARS,
  FREE_MAX_MESSAGES,
  FREE_MAX_OUTPUT_TOKENS,
  FREE_MODELS,
  limitFreeRequest,
} from '../../api/_limits';
import { MAX_HIST } from '../constants/config';
import { DEFAULT_MODEL_ID } from '../constants/models';
import { FREE_DEPTH } from '../constants/prompts';

const msg = (content = 'こんにちは', role = 'user') => ({ role, content });
const base = { model: DEFAULT_MODEL_ID, messages: [msg()], max_completion_tokens: 100 };

describe('limitFreeRequest', () => {
  it('画面が送る内容はそのまま通す', () => {
    const r = limitFreeRequest({ ...base, response_format: { type: 'json_object' } });
    expect(r).toEqual({
      ok: true,
      body: { ...base, response_format: { type: 'json_object' } },
    });
  });

  it('許可していないモデルを断る', () => {
    expect(limitFreeRequest({ ...base, model: 'gpt-6-pro' })).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(limitFreeRequest({ messages: [msg()] })).toMatchObject({ ok: false, status: 403 });
  });

  it('出力の上限を超えた指定は上限に、無効な指定は既定にそろえる', () => {
    for (const v of [999_999, undefined, -5, 'abc']) {
      const r = limitFreeRequest({ ...base, max_completion_tokens: v });
      expect(r.ok && r.body.max_completion_tokens).toBe(FREE_MAX_OUTPUT_TOKENS);
    }
  });

  it('画面が使わない項目は送らない', () => {
    const r = limitFreeRequest({ ...base, n: 10, tools: [{}], stream: true, max_tokens: 9 });
    expect(r.ok && Object.keys(r.body).sort()).toEqual([
      'max_completion_tokens',
      'messages',
      'model',
    ]);
  });

  it('大きすぎる入力を断る', () => {
    const r = limitFreeRequest({ ...base, messages: [msg('あ'.repeat(FREE_MAX_INPUT_CHARS + 1))] });
    expect(r).toMatchObject({ ok: false, status: 413 });
  });

  it('件数や形式が正しくないメッセージを断る', () => {
    const bad: unknown[] = [
      [],
      'text',
      Array.from({ length: FREE_MAX_MESSAGES + 1 }, () => msg()),
      [msg('x', 'tool')],
      [{ role: 'user', content: [{ type: 'image_url' }] }],
      [null],
    ];
    for (const messages of bad) {
      expect(limitFreeRequest({ ...base, messages })).toMatchObject({ ok: false, status: 400 });
    }
    expect(limitFreeRequest(null)).toMatchObject({ ok: false, status: 400 });
  });

  it('上限が画面側の設定を下回らない', () => {
    expect(FREE_MODELS).toContain(DEFAULT_MODEL_ID);
    for (const d of Object.values(FREE_DEPTH)) {
      expect(d.maxTokens).toBeLessThanOrEqual(FREE_MAX_OUTPUT_TOKENS);
    }
    expect(FREE_MAX_MESSAGES).toBeGreaterThanOrEqual(MAX_HIST + 2);
  });
});
