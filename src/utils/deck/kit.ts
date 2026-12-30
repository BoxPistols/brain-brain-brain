import type PptxGenJS from 'pptxgenjs';
import type { AIResults, Idea } from '../../types';
import { ll } from '../formatters';
import type { DeckIcon, IconSet } from './icons';
import { fit, LINE, lineCount } from './text';

/**
 * 色は番号で指定し、値はテーマに入れる。PowerPointの「デザイン > バリエーション > 配色」で
 * 全スライドの色を一度に変えられる。
 */
export const INK = 'tx1';
export const SUB = 'tx2';
export const PAPER = 'bg1';
export const PANEL = 'bg2';
export const MAIN = 'accent1'; // そのデザインの主役の色。やること
export const WARN = 'accent2'; // 注意点
export const EXAMPLE = 'accent3'; // 例、確認する数字
export const RULE = 'accent4'; // 罫線、空の目盛り
export const POINT = 'accent5'; // 1か所だけ目立たせる色
export const PALE = 'accent6'; // 主役の色を薄めた面

export const W = 13.33;
export const H = 7.5;
export const M = 0.6;
export const FULL = W - M * 2;
export const TOP = 1.75;
export const BOTTOM = 6.7;
export const LEVEL: Record<string, number> = { Low: 1, Medium: 2, High: 3 };

export type Box = [x: number, y: number, w: number, h: number];
export type Slide = ReturnType<PptxGenJS['addSlide']>;
export type Frame = 'COVER' | 'ACTION' | 'IDEA' | 'CONTENT' | 'DRAFT';

export interface DeckContent {
  name: string;
  service: string;
  date: string;
  sample?: string;
  ideas: Idea[];
  first?: AIResults['firstStep'];
  /** 今週やること。無ければ最初の案の題名 */
  actionLabel: string;
  action: string;
  reasonLabel: string;
  reason: string;
  situation: string;
  view: string;
  notes: string;
}

export interface FrameSpec {
  bg?: string;
  /** 面いっぱいの色。スライドではなくレイアウト側に置き、誤って動かないようにする */
  fields?: { box: Box; color: string }[];
  title: {
    box: Box;
    size: number;
    color?: string;
    valign?: 'top' | 'middle' | 'bottom';
  };
  /** 下の題名とページ番号の色。null なら出さない */
  foot?: { name: string; page: string; x?: number } | null;
}

export interface Design {
  colors: Record<
    | 'dk1'
    | 'lt1'
    | 'dk2'
    | 'lt2'
    | 'accent1'
    | 'accent2'
    | 'accent3'
    | 'accent4'
    | 'accent5'
    | 'accent6',
    string
  > &
    Partial<Record<'hlink' | 'folHlink', string>>;
  headFont: string;
  bodyFont: string;
  /** 主役の色の上に置く文字の色 */
  onMain: string;
  /** 白い面で主役として見せる文字の色 */
  mainText: string;
  numberShape: 'rect' | 'ellipse';
  /** 絵のアイコンの代わりに円を置く */
  plainIcons?: boolean;
  /** 紙の染みと印刷のかすれを重ねる */
  grain?: boolean;
  frames: Record<Frame, FrameSpec>;
  cover: (k: Kit, c: DeckContent) => void;
  action: (k: Kit, c: DeckContent) => void;
  situation: (k: Kit, c: DeckContent) => void;
  idea: (k: Kit, s: Slide, p: IdeaView) => void;
}

export interface IdeaView {
  no: number;
  body: string;
  example: string;
  caution: string;
  reason: string;
  ratings: { label: string; value: string; level: number }[];
}

export interface TextOptions {
  max?: number;
  min?: number;
  color?: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  head?: boolean;
  line?: number;
}

export const createKit = (pptx: PptxGenJS, design: Design, icons: IconSet, footer: string) => {
  const { paper, worn } = design.grain ? icons : {};
  (Object.entries(design.frames) as [Frame, FrameSpec][]).forEach(([name, f]) => {
    const [x, y, w, h] = f.title.box;
    pptx.defineSlideMaster({
      title: name,
      background: { color: f.bg ?? PAPER },
      objects: [
        ...(f.fields ?? []).map(({ box, color }) => ({
          rect: { x: box[0], y: box[1], w: box[2], h: box[3], fill: { color } },
        })),
        ...(paper ? [{ image: { data: paper, x: 0, y: 0, w: W, h: H } }] : []),
        {
          placeholder: {
            options: {
              name: 'title',
              type: 'title' as const,
              x,
              y,
              w,
              h,
              margin: 0,
              fontSize: f.title.size,
              bold: true,
              color: f.title.color ?? INK,
              align: 'left' as const,
              valign: f.title.valign ?? 'middle',
            },
            text: '',
          },
        },
        ...(f.foot
          ? [
              {
                text: {
                  text: footer,
                  options: {
                    x: f.foot.x ?? M,
                    y: 6.95,
                    w: 7.4,
                    h: 0.3,
                    fontSize: 12,
                    color: f.foot.name,
                    margin: 0,
                  },
                },
              },
            ]
          : []),
      ],
      ...(f.foot
        ? {
            slideNumber: {
              x: W - M - 0.8,
              y: 6.95,
              w: 0.8,
              h: 0.3,
              fontSize: 12,
              color: f.foot.page,
              align: 'right' as const,
            },
          }
        : {}),
    });
  });

  /** 最後の行が1〜2文字だけになるときは、少し小さくして前の行に収める */
  const noOrphan = (t: string, w: number, pt: number) => {
    const lines = lineCount(t, w, pt);
    if (lines < 2 || t.includes('\n')) return pt;
    const units = [...t].reduce((n, c) => n + (/[ -~]/.test(c) ? 0.55 : 1), 0);
    if (units - (lines - 1) * ((w * 72) / pt) > 2.5) return pt;
    for (let p = pt - 1; p >= pt * 0.85; p--) if (lineCount(t, w, p) < lines) return p;
    return pt;
  };

  const slide = (frame: Frame, title: string, notes?: string): Slide => {
    const s = pptx.addSlide({ masterName: frame });
    const { box, size } = design.frames[frame].title;
    const [, , w, h] = box;
    const f = fit(title, w, h, size, 16, 1.25);
    const pt = noOrphan(f.text, w, f.pt);
    s.addText([{ text: f.text, options: pt < size ? { fontSize: pt } : {} }], {
      placeholder: 'title',
    });
    if (notes) s.addNotes(notes);
    return s;
  };

  const shape = (
    s: Slide,
    [x, y, w, h]: Box,
    color: string,
    o: {
      kind?: Parameters<Slide['addShape']>[0];
      tint?: number;
      rotate?: number;
    } = {},
  ) =>
    s.addShape(o.kind ?? 'rect', {
      x,
      y,
      w,
      h,
      ...(o.rotate ? { rotate: o.rotate } : {}),
      fill: { color, transparency: o.tint ?? 0 },
    });

  const text = (s: Slide, t: string, [x, y, w, h]: Box, o: TextOptions = {}) => {
    if (!t) return;
    const max = o.max ?? 18;
    const line = o.line ?? (o.head ? 1.25 : LINE);
    let f = fit(t, w, h, max, o.min ?? 14, line);
    if (o.head) f = { ...f, pt: noOrphan(f.text, w, f.pt) };
    s.addText(f.text, {
      x,
      y,
      w,
      h,
      margin: 0,
      fontSize: f.pt,
      lineSpacing: f.pt * line,
      color: o.color ?? INK,
      bold: o.bold ?? false,
      align: o.align ?? 'left',
      valign: o.valign ?? 'top',
      lang: 'ja-JP',
      isTextBox: true,
      ...(o.head ? { fontFace: '+mj-lt' } : {}),
    });
  };

  const icon = (s: Slide, n: DeckIcon, x: number, y: number, d: number, tone: 'light' | 'dark') =>
    design.plainIcons
      ? shape(s, [x, y, d, d], POINT, { kind: 'ellipse' })
      : s.addImage({ data: icons[tone][n], x, y, w: d, h: d });

  /** 4分の1の円。角 corner を中心にして升目いっぱいに描く */
  const quarter = (
    s: Slide,
    [x, y, d]: [number, number, number],
    color: string,
    corner: 'tl' | 'tr' | 'bl' | 'br',
  ) => {
    const c = d * 0.4477;
    const at = (px: number, py: number) => ({
      x: corner[1] === 'l' ? px : d - px,
      y: corner[0] === 't' ? py : d - py,
    });
    const curve = (a: [number, number], b: [number, number], e: [number, number]) => {
      const [p1, p2, p3] = [at(...a), at(...b), at(...e)];
      return { ...p3, curve: { type: 'cubic' as const, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y } };
    };
    // 型定義に custGeom が無いので、型だけ合わせる
    s.addShape('custGeom' as Parameters<Slide['addShape']>[0], {
      x,
      y,
      w: d,
      h: d,
      fill: { color },
      points: [
        { ...at(0, 0), moveTo: true },
        at(d, 0),
        curve([d, d - c], [d - c, d], [0, d]),
        { close: true },
      ],
    });
  };

  /**
   * 図形の上に質感を重ねる。レイアウトに敷いた1枚と柄がつながる位置で切り抜く。
   * 文字を載せる面は soft にして、かすれを入れない
   */
  const wear = (s: Slide, [x, y, w, h]: Box, soft = false) => {
    const data = soft ? paper : worn;
    if (data) s.addImage({ data, x, y, w: W, h: H, sizing: { type: 'crop', x, y, w, h } });
  };

  /** 横の細い罫線 */
  const rule = (s: Slide, x: number, y: number, w: number, color = RULE) =>
    s.addShape('line', { x, y, w, h: 0, line: { color, width: color === RULE ? 0.75 : 1.25 } });

  /** 案の番号 */
  const number = (
    s: Slide,
    n: number,
    x: number,
    y: number,
    d: number,
    color = MAIN,
    on = design.onMain,
  ) =>
    s.addText(`${n}`, {
      shape: design.numberShape,
      x,
      y,
      w: d,
      h: d,
      margin: 0,
      fill: { color },
      color: on,
      bold: true,
      fontSize: Math.round(d * 32),
      align: 'center',
      valign: 'middle',
    });

  /** 見出しと文だけの面 */
  const block = (
    s: Slide,
    label: string,
    body: string,
    [x, y, w, h]: Box,
    o: {
      fill: string;
      tint?: number;
      labelColor?: string;
      color?: string;
      max?: number;
      min?: number;
    },
  ) => {
    shape(s, [x, y, w, h], o.fill, { tint: o.tint });
    text(s, label, [x + 0.35, y + 0.28, w - 0.7, 0.35], {
      max: 14,
      bold: true,
      color: o.labelColor ?? design.mainText,
    });
    text(s, body, [x + 0.35, y + 0.75, w - 0.7, h - 1], {
      max: o.max ?? 18,
      min: o.min ?? 12,
      color: o.color,
    });
  };

  return { pptx, design, slide, shape, quarter, wear, rule, text, icon, number, block };
};

export type Kit = ReturnType<typeof createKit>;

export const ratingsOf = (d: Idea): IdeaView['ratings'] =>
  (
    [
      ['優先度', d.priority],
      ['工数', d.effort],
      ['インパクト', d.impact],
    ] as const
  ).map(([label, v]) => ({ label, value: ll(v), level: LEVEL[v] ?? 2 }));
