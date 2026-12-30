/** スライドに載せる文の整理。長い文を、短い面に分ける */

export interface IdeaParts {
  body: string;
  example: string;
  caution: string;
}

const clean = (s: string) =>
  s
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\r/g, '')
    .trim();

/** 文ごとに分ける。かぎかっこの中の「。」では切らない */
export const sentences = (s: string): string[] =>
  (clean(s).match(/(?:「[^」\n]*」|[^。\n])+。?/g) ?? []).map((x) => x.trim()).filter(Boolean);

/** 案の説明を「やること」「例」「注意点」に分ける */
export const splitIdea = (description: string): IdeaParts => {
  const parts: Record<keyof IdeaParts, string[]> = { body: [], example: [], caution: [] };
  const marked = clean(description)
    .replace(/\s*(※|例[:：])/g, '\n$1')
    .replace(/([（(「])\n/g, '$1');
  for (const s of sentences(marked)) {
    if (/^※/.test(s)) parts.caution.push(s.replace(/^※\s*(トレードオフ[:：]\s*)?/, ''));
    else if (/^例[:：]/.test(s)) parts.example.push(s.replace(/^例[:：]\s*/, ''));
    else parts.body.push(s);
  }
  if (!parts.body.length) {
    parts.body = parts.example.splice(0);
  }
  return {
    body: parts.body.join('\n'),
    example: parts.example.join('\n'),
    caution: parts.caution.join('\n'),
  };
};

/** 全角を1、半角を0.6として数えた幅 */
const width = (s: string) => [...s].reduce((n, c) => n + (/[ -~｡-ﾟ]/.test(c) ? 0.6 : 1), 0);

export const LINE = 1.5;

/** 指定した大きさで何行になるか。w はインチ */
export const lineCount = (text: string, w: number, pt: number): number => {
  // 行末の禁則で1文字早く折れることがあるので、その分を引く
  const perLine = Math.max(1, Math.floor((w * 72) / pt) - 1);
  return text.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil(width(p) / perLine)), 0);
};

const maxLines = (h: number, pt: number, line = LINE) =>
  Math.max(1, Math.floor((h * 72) / (pt * line)));

export interface Fitted {
  text: string;
  pt: number;
  /** 入りきらず、続きをノートに回したか */
  cut: boolean;
}

const MORE = '（続きはノートにあります）';

/** 枠に入る最大の文字サイズを選ぶ。最小でも入らないときは文の切れ目で止める */
export const fit = (
  text: string,
  w: number,
  h: number,
  max: number,
  min = 12,
  line = LINE,
): Fitted => {
  const t = clean(text);
  for (let pt = max; pt >= min; pt--) {
    if (lineCount(t, w, pt) <= maxLines(h, pt, line)) return { text: t, pt, cut: false };
  }
  const room = maxLines(h, min, line);
  const kept: string[] = [];
  for (const s of sentences(t)) {
    if (lineCount([...kept, s, MORE].join('\n'), w, min) > room) break;
    kept.push(s);
  }
  if (!kept.length) {
    const perLine = Math.floor((w * 72) / min) - 1;
    kept.push(
      [...t.replace(/\n/g, '')].slice(0, perLine * Math.max(1, room - 1) - 1).join('') + '…',
    );
  }
  return { text: [...kept, MORE].join('\n'), pt: min, cut: true };
};

/** 長い文を、枠に入る量ごとに分ける。文は捨てない */
export const paginate = (text: string, w: number, h: number, pt: number): string[] => {
  const room = maxLines(h, pt);
  const hard = Math.floor(((w * 72) / pt - 1) * room * 0.9);
  const blocks = clean(text)
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .flatMap((l) =>
      lineCount(l, w, pt) > room ? (l.match(new RegExp(`.{1,${hard}}`, 'gu')) ?? []) : [l],
    );
  const pages: string[] = [];
  let cur: string[] = [];
  for (const b of blocks) {
    if (cur.length && lineCount([...cur, b].join('\n'), w, pt) > room) {
      pages.push(cur.join('\n').trim());
      cur = [];
    }
    cur.push(b);
  }
  if (cur.length) pages.push(cur.join('\n').trim());
  return pages.filter(Boolean);
};
