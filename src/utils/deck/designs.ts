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

/**
 * 共有。バウハウス。白い紙に、墨と深緑と灰だけ。
 * 1ページに大きな図形を1つ置き、45度の軸か、紙の端に合わせる。
 * 軸をまたぐ所で色を入れ替える。飾りの小さな図形は足さない
 */
const share: Design = {
  colors: {
    dk1: '1E1B18',
    lt1: 'FFFFFF',
    dk2: '5A544B',
    lt2: 'F1EFEA',
    accent1: '2F5A4C',
    accent2: '2F5A4C',
    accent3: '1E1B18',
    accent4: 'BDB6A9',
    accent5: 'CFC8BB',
    accent6: 'E3DED4',
  },
  headFont: 'Meiryo',
  bodyFont: 'Meiryo',
  onMain: PAPER,
  mainText: INK,
  numberShape: 'ellipse',
  plainIcons: true,
  frames: {
    COVER: { title: { box: [M, 0.6, 6.2, 3.6], size: 60, valign: 'top' }, foot: null },
    ACTION: {
      bg: MAIN,
      title: { box: [M, 0.6, 9, 0.8], size: 30, color: PAPER },
      foot: { name: PAPER, page: PAPER },
    },
    SPLIT: {
      fields: [{ box: [W / 2, 0, W / 2, H], color: INK }],
      title: { box: [M, 0.5, 4.4, 0.9], size: 32 },
      foot: { name: SUB, page: PAPER },
    },
    IDEA: {
      title: { box: [4.7, 0.45, 8.03, 1.2], size: 32, valign: 'top' },
      foot: { name: SUB, page: SUB, x: 4.7 },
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
    const [x, y, r] = [10.1, H / 2, 3.2];
    // 小さい2つの円の直径を足すと、大きい円の直径になる
    const [big, small] = [2.1, 1.1];
    const on = (t: number): [number, number] => [x + t * Math.SQRT1_2, y - t * Math.SQRT1_2];
    k.sector(s, [x, y], r, 135, 315, MAIN);
    k.sector(s, on(r - big), big, -45, 135, INK);
    k.sector(s, on(small - r), small, 135, 315, INK);
    k.sector(s, on(small - r), small, -45, 135, POINT);
    const end = W - x;
    s.addShape('line', {
      x: x - y,
      y: y - end,
      w: y + end,
      h: y + end,
      flipV: true,
      line: { color: INK, width: 1.5 },
    });
    k.text(s, c.service, [M, 5.75, 5.4, 0.7], { max: 20, bold: true, valign: 'bottom' });
    k.text(s, [c.date, c.sample].filter(Boolean).join('　'), [M, 6.6, 5.4, 0.35], {
      max: 14,
      min: 12,
      color: SUB,
    });
  },
  action: (k, c) => {
    const s = k.slide('ACTION', c.actionLabel, c.notes);
    const r = 3.1;
    // 角から45度の軸で、墨と白に分ける
    k.sector(s, [W, H], r, 180, 225, INK);
    k.sector(s, [W, H], r, 225, 270, PAPER);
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
      k.text(s, c.reason, [1.7, 4.95, 7.4, 1.7], { max: 20, color: PAPER });
    }
  },
  situation: (k, c) => {
    const s = k.slide('SPLIT', '今の状況と、見立て', c.notes);
    const x = W / 2;
    // 境目に半円を置く。左は深緑、右は白
    k.sector(s, [x, 0], 1.5, 90, 180, MAIN);
    k.sector(s, [x, 0], 1.5, 0, 90, PAPER);
    k.text(s, '今の状況', [M, TOP + 0.2, 4, 0.5], { max: 22, bold: true });
    k.text(s, c.situation, [M, TOP + 0.95, 5.3, 3.9], { max: 22 });
    k.text(s, '見立て', [x + 0.6, TOP + 0.2, 4, 0.5], { max: 22, bold: true, color: PAPER });
    k.text(s, c.view, [x + 0.6, TOP + 0.95, x - 1.2, 3.9], { max: 22, min: 12, color: PAPER });
  },
  idea: (k, s, p) => {
    // 案の番号ごとに、円・正方形・直角三角形。どれも紙の角に付ける
    const d = 3.75;
    const kind = (p.no - 1) % 3;
    const color = p.no % 2 ? MAIN : INK;
    if (kind === 0) k.shape(s, [0, 0, d, d], color, { kind: 'ellipse' });
    else if (kind === 1) k.shape(s, [0, 0, d, d], color);
    else k.shape(s, [0, 0, 4.4, 4.4], color, { kind: 'rtTriangle', flipV: true });
    const mid = kind === 2 ? 1.3 : d / 2;
    k.text(s, `${p.no}`, [mid - 1.25, mid - 1.1, 2.5, 2.2], {
      max: 130,
      min: 60,
      bold: true,
      head: true,
      line: 1,
      align: 'center',
      valign: 'middle',
      color: PAPER,
    });
    // 円の大きさで高・中・低を見せる
    p.ratings.forEach((r, i) => {
      const y = 4.72 + i * 0.78;
      const size = r.level * 0.2;
      k.text(s, r.label, [M, y, 1.4, 0.6], { max: 14, valign: 'middle', color: SUB });
      k.shape(s, [2.4 - size / 2, y + 0.3 - size / 2, size, size], INK, { kind: 'ellipse' });
      k.text(s, r.value, [2.95, y, 0.6, 0.6], { max: 22, bold: true, valign: 'middle' });
    });
    const x = 4.7;
    const w = W - M - x;
    const note = p.caution || p.reason;
    k.text(s, p.body, [x, 2.05, w, p.example ? 1.65 : 3.2], { max: p.example ? 22 : 26 });
    if (p.example) {
      k.shape(s, [x, 3.9, W - x, 0.1], INK);
      k.text(s, '例', [x, 4.25, 0.7, 0.45], { max: 20, bold: true, color: MAIN });
      k.text(s, p.example, [x + 0.8, 4.25, w - 0.8, 1.2], { max: 20 });
    }
    if (note) {
      k.text(s, p.caution ? '注意点' : '最初にやる理由', [x, 5.72, 1.7, 0.35], {
        max: 16,
        bold: true,
        color: p.caution ? WARN : INK,
      });
      k.text(s, note, [x + 1.75, 5.72, w - 1.75, 1.05], { max: 16, min: 12 });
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
