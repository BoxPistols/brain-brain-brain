import {
  BOTTOM,
  EXAMPLE,
  FULL,
  H,
  INK,
  M,
  MAIN,
  PALE,
  PANEL,
  PAPER,
  POINT,
  RULE,
  SUB,
  TOP,
  W,
  WARN,
  type Design,
  type Kit,
  type Slide,
} from './kit';

import type { DesignId } from './choices';

const COMMON = { dk1: '1F1F1F', lt1: 'FFFFFF', dk2: '595959' };

/** 会議。紺の升目。「どの案から始めるか」の図と同じ形を全体のモチーフにする */
const meeting: Design = {
  colors: {
    ...COMMON,
    lt2: 'F2F3F5',
    accent1: '14305C',
    accent2: 'A8440B',
    accent3: '1F6B52',
    accent4: 'C6CAD1',
    accent5: 'D6452B',
    accent6: 'E3E9F2',
  },
  headFont: 'Meiryo',
  bodyFont: 'Meiryo',
  onMain: PAPER,
  mainText: MAIN,
  numberShape: 'rect',
  frames: {
    COVER: {
      title: { box: [M, 1.5, 6.9, 2.5], size: 44, color: MAIN, valign: 'bottom' },
      foot: null,
    },
    ACTION: {
      fields: [{ box: [0, 0, 4.2, H], color: MAIN }],
      title: { box: [M, 2.55, 3.2, 1.6], size: 34, color: PAPER, valign: 'top' },
      foot: { name: SUB, page: SUB, x: 5 },
    },
    IDEA: {
      fields: [{ box: [9.1, 0, W - 9.1, H], color: PANEL }],
      title: { box: [2, 0.6, 6.7, 1.2], size: 30 },
      foot: { name: SUB, page: SUB },
    },
    DRAFT: {
      fields: [{ box: [8.9, 0, W - 8.9, H], color: EXAMPLE }],
      title: { box: [M, 0.5, 7.9, 0.9], size: 30, color: MAIN },
      foot: { name: SUB, page: PAPER },
    },
    CONTENT: {
      title: { box: [M, 0.5, FULL, 0.9], size: 30, color: MAIN },
      foot: { name: SUB, page: SUB },
    },
  },
  cover: (k, c) => {
    const s = k.slide('COVER', c.name);
    const d = H / 3;
    const cells: [number, number, string, number][] = [
      [1, 0, MAIN, 0],
      [2, 0, MAIN, 25],
      [1, 1, MAIN, 80],
      [2, 1, POINT, 0],
      [0, 2, MAIN, 90],
      [1, 2, MAIN, 45],
      [2, 2, MAIN, 0],
    ];
    cells.forEach(([col, row, color, tint]) =>
      k.shape(s, [W - d * (3 - col), row * d, d, d], color, { tint }),
    );
    k.icon(s, 'status', W - d * 2 + 0.75, 0.75, 1, 'light');
    k.icon(s, 'flag', W - d + 0.75, d + 0.75, 1, 'light');
    k.icon(s, 'list', W - d + 0.75, d * 2 + 0.75, 1, 'light');
    k.text(s, c.service, [M, 4.25, 6.4, 0.7], { max: 20, color: SUB });
    k.text(s, [c.date, c.sample].filter(Boolean).join('　'), [M, 6.7, 4.9, 0.35], {
      max: 14,
      min: 12,
      color: SUB,
    });
  },
  action: (k, c) => {
    const s = k.slide('ACTION', c.actionLabel, c.notes);
    k.icon(s, 'flag', M, 1.35, 0.9, 'light');
    k.text(s, c.action, [5, 1.3, 7.7, c.reason ? 3.3 : 4.8], {
      max: 38,
      min: 20,
      bold: true,
      head: true,
      line: 1.4,
      color: MAIN,
      valign: c.reason ? 'top' : 'middle',
    });
    if (c.reason)
      k.block(s, c.reasonLabel, c.reason, [5, 4.9, 7.73, 1.65], { fill: PALE, max: 20 });
  },
  situation: (k, c) => {
    const s = k.slide('CONTENT', '今の状況と、見立て', c.notes);
    k.shape(s, [M, TOP, 4.9, BOTTOM - TOP], PANEL);
    k.shape(s, [6.35, TOP, W - 6.35 - M, BOTTOM - TOP], MAIN);
    k.shape(s, [5.62, 3.85, 0.62, 0.75], POINT, { kind: 'rightArrow' });
    k.text(s, '今の状況', [M + 0.4, TOP + 0.35, 4, 0.4], { max: 16, bold: true, color: MAIN });
    k.text(s, c.situation, [M + 0.4, TOP + 0.95, 4.1, 3.7], { max: 20 });
    k.text(s, '見立て', [6.75, TOP + 0.35, 4, 0.4], { max: 16, bold: true, color: PAPER });
    k.text(s, c.view, [6.75, TOP + 0.95, 5.6, 3.7], { max: 20, color: PAPER });
  },
  idea: (k, s, p) => {
    k.number(s, p.no, M, 0.6, 1.2);
    k.text(s, p.body, [M, 2.2, 8, p.example ? 2.15 : 4.3], { max: p.example ? 22 : 26 });
    if (p.example) k.block(s, '例', p.example, [M, 4.55, 8, 2.1], { fill: PALE, max: 20 });
    p.ratings.forEach((r, i) => {
      const y = 0.6 + i * 1.15;
      k.text(s, r.label, [9.5, y + 0.05, 1.8, 0.35], { max: 14, color: SUB });
      k.text(s, r.value, [11.7, y - 0.05, 1.03, 0.9], {
        max: 36,
        bold: true,
        head: true,
        align: 'right',
        color: r.level === 3 ? MAIN : INK,
      });
      [1, 2, 3].forEach((n) =>
        k.shape(s, [9.5 + (n - 1) * 0.52, y + 0.45, 0.44, 0.3], n <= r.level ? MAIN : RULE),
      );
    });
    const [label, body, color] = p.caution
      ? (['注意点', p.caution, WARN] as const)
      : (['最初にやる理由', p.reason, MAIN] as const);
    if (body) {
      k.text(s, label, [9.5, 4.55, 3.2, 0.4], { max: 14, bold: true, color });
      k.text(s, body, [9.5, 5, 3.23, 1.7], { max: 16, min: 12 });
    }
  },
};

/** 投影。黄と黒。1枚に置く文字を大きくする */
const stage: Design = {
  colors: {
    dk1: '161616',
    lt1: 'FFFFFF',
    dk2: '555555',
    lt2: 'F1F1F1',
    accent1: 'FFD21F',
    accent2: 'B3261E',
    accent3: '161616',
    accent4: 'CFCFCF',
    accent5: 'FFD21F',
    accent6: 'FFF3BF',
  },
  headFont: 'Meiryo',
  bodyFont: 'Meiryo',
  onMain: INK,
  mainText: INK,
  numberShape: 'ellipse',
  frames: {
    COVER: { bg: MAIN, title: { box: [M, 0.7, 11, 3.4], size: 60, valign: 'top' }, foot: null },
    ACTION: {
      bg: INK,
      title: { box: [M, 0.6, 9, 0.8], size: 28, color: MAIN },
      foot: { name: RULE, page: RULE },
    },
    IDEA: {
      fields: [{ box: [0, 0, 4.5, H], color: MAIN }],
      title: { box: [M, 3.7, 3.4, 2.9], size: 30, valign: 'top' },
      foot: { name: SUB, page: SUB, x: 5.1 },
    },
    DRAFT: {
      fields: [{ box: [8.9, 0, W - 8.9, H], color: EXAMPLE }],
      title: { box: [M, 0.5, 7.9, 0.9], size: 36 },
      foot: { name: SUB, page: PAPER },
    },
    CONTENT: { title: { box: [M, 0.45, FULL, 1], size: 36 }, foot: { name: SUB, page: SUB } },
  },
  cover: (k, c) => {
    const s = k.slide('COVER', c.name);
    k.shape(s, [7.9, 2.75, 6.6, 6.6], INK, { kind: 'ellipse' });
    k.text(s, `${c.ideas.length}`, [8.9, 3.35, 3.5, 2.6], {
      max: 150,
      min: 100,
      bold: true,
      head: true,
      line: 1.1,
      align: 'center',
      color: MAIN,
    });
    k.text(s, '件の案', [8.9, 6.1, 3.5, 0.7], {
      max: 28,
      bold: true,
      align: 'center',
      color: PAPER,
    });
    k.text(s, c.service, [M, 5.3, 6.8, 0.9], { max: 22, bold: true });
    k.text(s, [c.date, c.sample].filter(Boolean).join('　'), [M, 6.6, 6.8, 0.4], {
      max: 16,
      min: 12,
    });
  },
  action: (k, c) => {
    const s = k.slide('ACTION', c.actionLabel, c.notes);
    k.text(s, c.action, [M, 1.65, FULL, c.reason ? 3.6 : 4.8], {
      max: 50,
      min: 24,
      bold: true,
      head: true,
      line: 1.35,
      color: PAPER,
    });
    k.text(s, c.reason, [M, 5.5, FULL, 1.2], { max: 24, min: 16, color: MAIN });
  },
  situation: (k, c) => {
    const s = k.slide('CONTENT', '今の状況', c.notes);
    k.text(s, c.situation, [M, 1.6, FULL, 2.2], { max: 28, min: 16, bold: true });
    k.shape(s, [0, 4.05, W, H - 4.05], MAIN);
    k.text(s, '見立て', [M, 4.35, 2.2, 0.6], { max: 28, bold: true, head: true });
    k.text(s, c.view, [3.1, 4.4, 9.6, 2.3], { max: 22, min: 14 });
  },
  idea: (k, s, p) => {
    k.text(s, `${p.no}`, [M - 0.05, 0.3, 3.4, 3], {
      max: 170,
      min: 90,
      bold: true,
      head: true,
      line: 1.1,
    });
    k.text(s, p.body, [5.1, 0.7, 7.6, p.example ? 2.5 : 4.3], { max: 28, min: 16 });
    if (p.example) {
      k.shape(s, [5.1, 3.4, 7.63, 1.65], INK);
      k.text(s, '例', [5.4, 3.65, 0.7, 0.5], { max: 20, bold: true, color: MAIN });
      k.text(s, p.example, [6.1, 3.65, 6.35, 1.2], { max: 20, min: 14, color: PAPER });
    }
    p.ratings.forEach((r, i) => {
      const x = 5.1 + i * 1.35;
      k.text(s, r.label, [x, 5.35, 1.3, 0.35], { max: 14, color: SUB });
      k.text(s, r.value, [x, 5.7, 1.2, 0.95], { max: 48, bold: true, head: true });
    });
    const body = p.caution || p.reason;
    if (body) {
      k.text(s, p.caution ? '注意点' : '最初にやる理由', [9.4, 5.35, 3.3, 0.35], {
        max: 14,
        bold: true,
        color: p.caution ? WARN : INK,
      });
      k.text(s, body, [9.4, 5.75, 3.33, 1.05], { max: 16, min: 12 });
    }
  },
};

/** 案ごとの形と地の色。1ページに使う色は1色だけ */
const TILES = [
  { ground: EXAMPLE, kind: 'ellipse' },
  { ground: MAIN, kind: 'rect' },
  { ground: INK, kind: 'triangle' },
] as const;

/** 縞。区画の中に太い横線を並べる */
const stripes = (k: Kit, s: Slide, [x, y, d]: [number, number, number], color: string) =>
  [0, 1, 2, 3].forEach((n) => k.shape(s, [x, y + (d / 8) * (n * 2 + 0.5), d, d / 8], color));

/**
 * 共有。1920年代の印刷物のようなバウハウス。方眼の区画に円・三角形・縞・斜線を入れる。
 * 色は日に焼けた紙と墨が中心で、れんが色・藍鼠・黄土は控えめに使う。
 * 図形には印刷のかすれを重ね、文字はその上に置く
 */
const share: Design = {
  colors: {
    dk1: '27231E',
    lt1: 'E9DFC8',
    dk2: '574D3F',
    lt2: 'DACEB3',
    accent1: '96392B',
    accent2: '8A3022',
    accent3: '34495A',
    accent4: 'B9AB8C',
    accent5: 'BC8E3E',
    accent6: 'CDB484',
  },
  headFont: 'Meiryo',
  bodyFont: 'Meiryo',
  onMain: PAPER,
  mainText: INK,
  numberShape: 'ellipse',
  plainIcons: true,
  grain: true,
  frames: {
    COVER: {
      fields: [
        { box: [W - 5, 0, 2.5, 2.5], color: MAIN },
        { box: [W - 5, 2.5, 5, 5], color: INK },
      ],
      title: { box: [M, 0.65, 6.9, 3.9], size: 64, valign: 'top' },
      foot: null,
    },
    ACTION: {
      bg: MAIN,
      title: { box: [M, 0.6, 9, 0.8], size: 30, color: PAPER },
      foot: { name: PAPER, page: PAPER },
    },
    IDEA: {
      fields: [{ box: [0, H / 2, H / 2, H / 2], color: INK }],
      title: { box: [4.5, 0.4, 8.23, 1.25], size: 32 },
      foot: { name: SUB, page: SUB, x: 4.5 },
    },
    DRAFT: {
      fields: [{ box: [8.9, 0, W - 8.9, H], color: EXAMPLE }],
      title: { box: [M, 0.5, 7.9, 0.9], size: 32 },
      foot: { name: SUB, page: PAPER },
    },
    CONTENT: { title: { box: [M, 0.5, FULL, 0.9], size: 32 }, foot: { name: SUB, page: SUB } },
  },
  cover: (k, c) => {
    const s = k.slide('COVER', c.name);
    const d = 2.5;
    const x = W - d * 2;
    k.quarter(s, [x, 0, d], INK, 'br');
    stripes(k, s, [x + d, 0, d], INK);
    // 大きい区画。円の中心に、4分の1の円の角と斜線を通す
    k.shape(s, [x + 0.5, d + 0.5, 4, 4], POINT, { kind: 'ellipse' });
    k.quarter(s, [x + d, d * 2, 2], MAIN, 'tl');
    s.addShape('line', {
      x,
      y: d,
      w: d * 2,
      h: d * 2,
      flipV: true,
      line: { color: PAPER, width: 2.5 },
    });
    k.shape(s, [x + 3.45, d + 1.05, 0.5, 0.5], INK, { kind: 'ellipse' });
    k.wear(s, [x, 0, d * 2, H]);
    k.shape(s, [M, 5, 1.1, 0.1], INK);
    k.text(s, c.service, [M, 5.3, 6.9, 0.8], { max: 20, bold: true });
    k.text(s, [c.date, c.sample].filter(Boolean).join('　'), [M, 6.65, 6.9, 0.35], {
      max: 14,
      min: 12,
      color: SUB,
    });
  },
  action: (k, c) => {
    const s = k.slide('ACTION', c.actionLabel, c.notes);
    const d = 2.2;
    const y = BOTTOM - d;
    const x = W - d * 2;
    k.shape(s, [x, y, d, d], INK);
    k.quarter(s, [x, y, d], PAPER, 'bl');
    k.shape(s, [x + d, y, d, d], PAPER);
    stripes(k, s, [x + d, y, d], INK);
    k.wear(s, [x, y, d * 2, d]);
    k.text(s, c.action, [M, 1.45, FULL, 2.85], {
      max: 42,
      min: 20,
      bold: true,
      head: true,
      line: 1.35,
      color: PAPER,
    });
    if (c.reason) {
      k.text(s, c.reasonLabel, [M, 4.95, 1, 0.45], { max: 18, bold: true, color: PAPER });
      k.text(s, c.reason, [1.7, 4.95, 6.7, 1.7], { max: 20, color: PAPER });
    }
  },
  situation: (k, c) => {
    const s = k.slide('CONTENT', '今の状況と、見立て', c.notes);
    const d = (BOTTOM - TOP) / 4;
    const x = 5.9;
    k.text(s, '今の状況', [M, TOP + 0.4, 4, 0.5], { max: 22, bold: true });
    k.text(s, c.situation, [M, TOP + 1.2, 4.8, 3.5], { max: 20 });
    // 間の1列。三角は、左から右へ読む向き
    k.shape(s, [x, TOP, d, d], INK);
    k.quarter(s, [x, TOP, d], RULE, 'tl');
    k.shape(s, [x, TOP + d, d, d], POINT);
    k.shape(s, [x, TOP + d, d, d], INK, { kind: 'triangle', rotate: 90 });
    stripes(k, s, [x, TOP + d * 2, d], INK);
    k.shape(s, [x, TOP + d * 3, d, d], INK);
    k.quarter(s, [x, TOP + d * 3, d], RULE, 'br');
    k.shape(s, [x + d, TOP, W - x - d, BOTTOM - TOP], EXAMPLE);
    k.wear(s, [x, TOP, d, BOTTOM - TOP]);
    k.wear(s, [x + d, TOP, W - x - d, BOTTOM - TOP], true);
    const tx = x + d + 0.45;
    k.text(s, '見立て', [tx, TOP + 0.4, 4, 0.5], { max: 22, bold: true, color: PAPER });
    k.text(s, c.view, [tx, TOP + 1.2, W - M - tx, 3.5], { max: 20, color: PAPER });
  },
  idea: (k, s, p) => {
    const f = TILES[(p.no - 1) % TILES.length];
    const d = H / 2;
    const tri = f.kind === 'triangle';
    k.shape(s, [0, 0, d, d], f.ground);
    k.shape(s, [0.5, 0.5, d - 1, d - 1], tri ? POINT : PAPER, { kind: f.kind });
    // 上下の区画が同じ墨のときも、境目が分かるようにする
    if (tri) k.shape(s, [0, d - 0.05, d, 0.1], PAPER);
    k.wear(s, [0, 0, d, d]);
    k.text(s, `${p.no}`, [0.5, tri ? 1.3 : 0.5, d - 1, tri ? 1.95 : d - 1], {
      max: tri ? 88 : 115,
      min: 70,
      bold: true,
      head: true,
      line: 1.1,
      align: 'center',
      valign: 'middle',
    });
    // 縞の長さで高・中・低を見せる
    p.ratings.forEach((r, i) => {
      const y = d + 0.38 + i * 1.08;
      k.text(s, r.label, [0.5, y, 2, 0.32], { max: 14, color: PAPER });
      k.shape(s, [0.5, y + 0.4, r.level * 0.68, 0.34], PALE);
      k.text(s, r.value, [2.65, y + 0.25, 0.6, 0.64], {
        max: 24,
        bold: true,
        align: 'right',
        valign: 'middle',
        color: PAPER,
      });
    });
    const body = p.caution || p.reason;
    const x = 4.5;
    const w = W - M - x;
    k.text(s, p.body, [x, 2, w, p.example ? 1.6 : 3.2], { max: p.example ? 22 : 26 });
    if (p.example) {
      k.shape(s, [d, d, W - d, 1.65], f.ground);
      k.wear(s, [d, d, W - d, 1.65], true);
      k.text(s, '例', [x, d + 0.3, 0.6, 0.45], { max: 20, bold: true, color: PAPER });
      k.text(s, p.example, [x + 0.75, d + 0.3, w - 0.75, 1.15], { max: 20, color: PAPER });
    }
    if (body) {
      k.text(s, p.caution ? '注意点' : '最初にやる理由', [x, 5.72, 1.7, 0.35], {
        max: 16,
        bold: true,
        color: p.caution ? WARN : INK,
      });
      k.text(s, body, [x + 1.75, 5.72, w - 1.75, 1.05], { max: 16, min: 12 });
    }
  },
};

/** 提案書。白・黒・灰だけ。色味は入れず、明朝の大きさと余白、細い罫線で見せる */
const proposal: Design = {
  colors: {
    dk1: '111111',
    lt1: 'FFFFFF',
    dk2: '595959',
    lt2: 'F3F3F3',
    accent1: '111111',
    accent2: '111111',
    accent3: '2B2B2B',
    accent4: 'BFBFBF',
    accent5: '111111',
    accent6: 'E4E4E4',
    hlink: '111111',
    folHlink: '595959',
  },
  headFont: 'Yu Mincho',
  bodyFont: 'Yu Gothic',
  onMain: PAPER,
  mainText: MAIN,
  numberShape: 'rect',
  frames: {
    COVER: {
      bg: MAIN,
      title: { box: [1.2, 1.5, W - 2.4, 3], size: 56, color: PAPER, valign: 'middle' },
      foot: null,
    },
    ACTION: {
      title: { box: [1.2, 0.9, W - 2.4, 0.7], size: 24 },
      foot: { name: SUB, page: SUB, x: 1.2 },
    },
    IDEA: { title: { box: [2.6, 0.7, 10.1, 1.2], size: 34 }, foot: { name: SUB, page: SUB } },
    DRAFT: {
      fields: [{ box: [8.9, 0, W - 8.9, H], color: MAIN }],
      title: { box: [M, 0.5, 7.9, 0.9], size: 32 },
      foot: { name: SUB, page: PAPER },
    },
    CONTENT: { title: { box: [M, 0.55, FULL, 0.9], size: 32 }, foot: { name: SUB, page: SUB } },
  },
  cover: (k, c) => {
    const s = k.slide('COVER', c.name);
    k.rule(s, 1.2, 5.6, W - 2.4);
    k.text(s, c.service, [1.2, 5.85, 6.6, 0.8], { max: 20, head: true, color: PAPER });
    k.text(s, [c.date, c.sample].filter(Boolean).join('\n'), [8.1, 5.85, W - 9.3, 0.8], {
      max: 14,
      min: 12,
      align: 'right',
      color: RULE,
    });
  },
  action: (k, c) => {
    const s = k.slide('ACTION', c.actionLabel, c.notes);
    k.rule(s, 1.2, 1.75, W - 2.4, INK);
    k.text(s, c.action, [1.2, 2.2, W - 2.4, c.reason ? 3 : 4.2], {
      max: 42,
      min: 20,
      head: true,
      bold: true,
      line: 1.55,
    });
    if (c.reason) {
      k.rule(s, 1.2, 5.4, W - 2.4);
      k.text(s, c.reasonLabel, [1.2, 5.65, 1.1, 0.45], { max: 18, bold: true, head: true });
      k.text(s, c.reason, [2.5, 5.65, W - 3.7, 1.05], { max: 18 });
    }
  },
  situation: (k, c) => {
    const s = k.slide('CONTENT', '今の状況と、見立て', c.notes);
    const row = (label: string, body: string, y: number, color: string) => {
      k.rule(s, M, y, FULL, color);
      k.text(s, label, [M, y + 0.25, 2.7, 0.7], { max: 28, bold: true, head: true });
      k.text(s, body, [3.6, y + 0.3, W - M - 3.6, 1.95], { max: 24 });
    };
    row('今の状況', c.situation, TOP, INK);
    row('見立て', c.view, TOP + 2.5, INK);
  },
  idea: (k, s, p) => {
    k.text(s, `${p.no}`, [M, 0.35, 1.7, 1.75], {
      max: 100,
      min: 60,
      head: true,
      bold: true,
      line: 1.1,
    });
    k.rule(s, M, 2.1, FULL, INK);
    k.text(s, p.body, [2.6, 2.45, 6.1, p.example ? 2 : 4.1], { max: 20 });
    if (p.example) {
      k.shape(s, [2.6, 4.65, 6.1, 2.05], PANEL);
      k.text(s, '例', [2.9, 4.87, 1, 0.4], { max: 16, bold: true, head: true });
      k.text(s, p.example, [2.9, 5.3, 5.5, 1.25], { max: 20, head: true, bold: true, line: 1.45 });
    }
    p.ratings.forEach((r, i) => {
      const y = 2.3 + i * 0.72;
      k.text(s, r.label, [9.6, y, 1.9, 0.6], { max: 16, color: SUB, valign: 'middle' });
      k.text(s, r.value, [11.7, y, 1.03, 0.6], {
        max: 26,
        head: true,
        bold: r.level === 3,
        align: 'right',
        valign: 'middle',
        color: r.level === 3 ? INK : SUB,
      });
      k.rule(s, 9.6, y + 0.66, 3.13);
    });
    const body = p.caution || p.reason;
    if (body) {
      k.text(s, p.caution ? '注意点' : '最初にやる理由', [9.6, 4.8, 3.1, 0.4], {
        max: 16,
        bold: true,
        head: true,
      });
      k.text(s, body, [9.6, 5.25, 3.13, 1.45], { max: 16, min: 12 });
    }
  },
};

export const DESIGNS: Record<DesignId, Design> = { meeting, stage, share, proposal };
