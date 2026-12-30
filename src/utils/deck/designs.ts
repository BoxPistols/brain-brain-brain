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
  radius: 0,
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
  radius: 0,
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

/** 共有。緑と図形。例は吹き出しで見せる */
const share: Design = {
  colors: {
    ...COMMON,
    lt2: 'F3F4F4',
    accent1: '0B6B62',
    accent2: 'B23C0A',
    accent3: '2B5FA8',
    accent4: 'C9CDCC',
    accent5: 'FFC247',
    accent6: 'D9F0EB',
  },
  headFont: 'Meiryo',
  bodyFont: 'Meiryo',
  onMain: PAPER,
  mainText: MAIN,
  radius: 0.22,
  numberShape: 'ellipse',
  frames: {
    COVER: { title: { box: [M, 1.6, 6.9, 2.6], size: 42, valign: 'bottom' }, foot: null },
    ACTION: {
      bg: PALE,
      title: { box: [1.9, 0.6, 9, 0.95], size: 34, color: MAIN },
      foot: { name: SUB, page: SUB },
    },
    IDEA: { title: { box: [3.1, 0.5, 9.63, 1], size: 32 }, foot: { name: SUB, page: SUB, x: 3.1 } },
    DRAFT: {
      fields: [{ box: [8.9, 0, W - 8.9, H], color: EXAMPLE }],
      title: { box: [M, 0.5, 7.9, 0.9], size: 30 },
      foot: { name: SUB, page: PAPER },
    },
    CONTENT: { title: { box: [M, 0.5, FULL, 0.9], size: 30 }, foot: { name: SUB, page: SUB } },
  },
  cover: (k, c) => {
    const s = k.slide('COVER', c.name);
    const d = H / 3;
    const x1 = W - d * 2;
    const x2 = W - d;
    const tile = (x: number, y: number, color: string) =>
      k.shape(s, [x, y, d, d], color, { kind: 'rect' });
    tile(x1, 0, PALE);
    k.quarter(s, [x1, 0, d], MAIN, 'br');
    tile(x2, 0, MAIN);
    k.shape(s, [x2 + 0.5, 0.5, 1.5, 1.5], POINT, { kind: 'ellipse' });
    tile(x1, d, POINT);
    k.icon(s, 'idea', x1 + 0.65, d + 0.65, 1.2, 'dark');
    tile(x2, d, PALE);
    k.quarter(s, [x2, d, d], EXAMPLE, 'tl');
    tile(x1, d * 2, EXAMPLE);
    k.shape(s, [x1 + 0.5, d * 2 + 0.5, 1.5, 1.5], PAPER, { kind: 'ellipse' });
    tile(x2, d * 2, MAIN);
    k.icon(s, 'users', x2 + 0.65, d * 2 + 0.65, 1.2, 'light');
    k.text(s, c.service, [M, 4.45, 6.9, 0.7], { max: 20, color: SUB });
    k.text(s, [c.date, c.sample].filter(Boolean).join('　'), [M, 6.7, 6.9, 0.35], {
      max: 14,
      min: 12,
      color: SUB,
    });
  },
  action: (k, c) => {
    const s = k.slide('ACTION', c.actionLabel, c.notes);
    k.shape(s, [M, 0.55, 1.05, 1.05], MAIN, { kind: 'ellipse' });
    k.icon(s, 'flag', M + 0.27, 0.82, 0.51, 'light');
    k.bubble(s, [M, 1.95, FULL, c.reason ? 3 : 4.3], PAPER);
    k.text(s, c.action, [M + 0.6, 2.2, FULL - 1.2, c.reason ? 2.5 : 3.8], {
      max: 36,
      min: 20,
      bold: true,
      head: true,
      line: 1.4,
      valign: 'middle',
    });
    if (c.reason) {
      k.text(s, c.reasonLabel, [4.4, 5.65, 1.2, 0.5], { max: 18, bold: true, color: MAIN });
      k.text(s, c.reason, [5.5, 5.65, 7.2, 1.1], { max: 20 });
    }
  },
  situation: (k, c) => {
    const s = k.slide('CONTENT', '今の状況と、見立て', c.notes);
    const w = 5.75;
    const x2 = W - M - w;
    k.shape(s, [M, TOP, w, BOTTOM - TOP], PANEL);
    k.shape(s, [x2, TOP, w, BOTTOM - TOP], PALE);
    k.shape(s, [W / 2 - 0.55, 3.65, 1.1, 1.1], MAIN, { kind: 'ellipse' });
    k.icon(s, 'search', W / 2 - 0.27, 3.93, 0.54, 'light');
    k.text(s, '今の状況', [M + 0.45, TOP + 0.4, 4, 0.45], { max: 18, bold: true, color: SUB });
    k.text(s, c.situation, [M + 0.45, TOP + 1.05, w - 1.2, 3.6], { max: 20 });
    k.text(s, '見立て', [x2 + 0.75, TOP + 0.4, 4, 0.45], { max: 18, bold: true, color: MAIN });
    k.text(s, c.view, [x2 + 0.75, TOP + 1.05, w - 1.2, 3.6], { max: 20 });
  },
  idea: (k, s, p) => {
    // 左の列は表紙と同じ升目。案ごとに色の順を入れ替える
    const d = H / 3;
    const sets = [
      [POINT, INK, MAIN, PALE, EXAMPLE],
      [MAIN, PAPER, EXAMPLE, PALE, POINT],
      [EXAMPLE, PAPER, POINT, PALE, MAIN],
    ];
    const [a, onA, b, pale, e] = sets[(p.no - 1) % sets.length];
    const tile = (y: number, color: string) => k.shape(s, [0, y, d, d], color, { kind: 'rect' });
    tile(0, a);
    k.text(s, `${p.no}`, [0, 0, d, d], {
      max: 110,
      min: 80,
      bold: true,
      head: true,
      line: 1.1,
      align: 'center',
      valign: 'middle',
      color: onA,
    });
    tile(d, pale);
    k.quarter(s, [0, d, d], b, p.no % 2 ? 'bl' : 'tr');
    tile(d * 2, e);
    k.shape(s, [0.5, d * 2 + 0.5, 1.5, 1.5], pale, { kind: 'ellipse' });

    k.text(s, p.body, [3.1, 1.6, 9.63, p.example ? 1.85 : 3], { max: 24 });
    if (p.example) {
      k.bubble(s, [3.1, 3.75, 5.9, 2.35], EXAMPLE);
      k.text(s, '例', [3.5, 4, 1, 0.4], { max: 16, bold: true, color: PAPER });
      k.text(s, p.example, [3.5, 4.45, 5.1, 1.45], { max: 22, color: PAPER });
    }
    // 円の大きさで高・中・低を見せる
    const rx = p.example ? 9.95 : 3.7;
    const ry = p.example ? 4.3 : 5.4;
    p.ratings.forEach((r, i) => {
      const cx = rx + i * 1.15;
      const size = 0.56 + r.level * 0.16;
      const top = r.level === 3;
      k.shape(s, [cx - size / 2, ry - size / 2, size, size], top ? MAIN : RULE, {
        kind: 'ellipse',
      });
      k.text(s, r.value, [cx - size / 2, ry - size / 2, size, size], {
        max: 14 + r.level * 2,
        bold: true,
        align: 'center',
        valign: 'middle',
        color: top ? PAPER : INK,
      });
      k.text(s, r.label, [cx - 0.6, ry + 0.6, 1.2, 0.35], {
        max: 13,
        min: 12,
        align: 'center',
        color: SUB,
      });
    });
    const body = p.caution || p.reason;
    if (body) {
      const x = p.example ? 9.45 : 8;
      const y = p.example ? 5.45 : 4.95;
      const w = W - M - x;
      k.text(s, p.caution ? '注意点' : '最初にやる理由', [x, y, w, 0.35], {
        max: 14,
        bold: true,
        color: p.caution ? WARN : MAIN,
      });
      k.text(s, body, [x, y + 0.37, w, p.example ? 1.05 : 1.4], { max: 16, min: 12 });
    }
  },
};

const KANJI = [...'一二三四五六七八九十'];

/** 提案書。明朝と、広い色の面。余白を広く取る */
const proposal: Design = {
  colors: {
    ...COMMON,
    lt2: 'F4F4F4',
    accent1: '6E1A2B',
    accent2: '8A4B08',
    accent3: '3B4A5A',
    accent4: 'C8C8C8',
    accent5: '6E1A2B',
    accent6: 'F3E9EB',
  },
  headFont: 'Yu Mincho',
  bodyFont: 'Yu Gothic',
  onMain: PAPER,
  mainText: MAIN,
  radius: 0,
  numberShape: 'rect',
  frames: {
    COVER: {
      fields: [{ box: [0, 0, 9.4, H], color: MAIN }],
      title: { box: [M, 1.1, 8.5, 3.2], size: 54, color: PAPER, valign: 'top' },
      foot: null,
    },
    ACTION: {
      bg: MAIN,
      title: { box: [M, 0.7, FULL, 0.8], size: 28, color: PAPER },
      foot: { name: PAPER, page: PAPER },
    },
    IDEA: { title: { box: [2.6, 0.7, 10.1, 1.2], size: 34 }, foot: { name: SUB, page: SUB } },
    DRAFT: {
      fields: [{ box: [8.9, 0, W - 8.9, H], color: EXAMPLE }],
      title: { box: [M, 0.5, 7.9, 0.9], size: 32 },
      foot: { name: SUB, page: PAPER },
    },
    CONTENT: { title: { box: [M, 0.55, FULL, 0.9], size: 32 }, foot: { name: SUB, page: SUB } },
  },
  cover: (k, c) => {
    const s = k.slide('COVER', c.name);
    k.text(s, c.service, [M, 5.9, 8, 1], { max: 24, head: true, valign: 'bottom', color: PAPER });
    k.text(s, [c.date, c.sample].filter(Boolean).join('\n'), [9.8, 5.9, 2.93, 1], {
      max: 14,
      min: 12,
      valign: 'bottom',
      color: SUB,
    });
  },
  action: (k, c) => {
    const s = k.slide('ACTION', c.actionLabel, c.notes);
    k.text(s, c.action, [M, 1.9, FULL, c.reason ? 3.2 : 4.6], {
      max: 42,
      min: 20,
      head: true,
      bold: true,
      line: 1.6,
      color: PAPER,
    });
    if (c.reason) {
      k.text(s, c.reasonLabel, [M, 5.55, 1, 0.45], { max: 16, bold: true, color: PAPER });
      k.text(s, c.reason, [1.7, 5.55, 11, 1.1], { max: 18, color: PAPER });
    }
  },
  situation: (k, c) => {
    const s = k.slide('CONTENT', '今の状況と、見立て', c.notes);
    const row = (label: string, body: string, y: number, color: string) => {
      k.shape(s, [M, y, 2.4, 2.35], color);
      k.text(s, label, [M, y, 2.4, 2.35], {
        max: 24,
        bold: true,
        head: true,
        align: 'center',
        valign: 'middle',
        color: PAPER,
      });
      k.text(s, body, [3.5, y, 9.23, 2.35], { max: 20, valign: 'middle' });
    };
    row('今の状況', c.situation, TOP, EXAMPLE);
    row('見立て', c.view, TOP + 2.55, MAIN);
  },
  idea: (k, s, p) => {
    k.text(s, KANJI[p.no - 1] ?? `${p.no}`, [M, 0.4, 1.7, 1.7], {
      max: 88,
      min: 60,
      head: true,
      bold: true,
      line: 1.1,
      color: MAIN,
    });
    k.text(s, p.body, [2.6, 2.25, 6.1, p.example ? 2.2 : 4.3], { max: 20 });
    if (p.example) {
      k.text(s, '例', [2.6, 4.7, 1, 0.4], { max: 16, bold: true, color: MAIN });
      k.text(s, p.example, [2.6, 5.15, 6.1, 1.55], {
        max: 22,
        head: true,
        bold: true,
        line: 1.45,
        color: MAIN,
      });
    }
    p.ratings.forEach((r, i) => {
      const y = 2.25 + i * 0.7;
      k.text(s, r.label, [9.6, y, 1.9, 0.5], { max: 16, color: SUB, valign: 'middle' });
      k.text(s, r.value, [11.7, y, 1.03, 0.5], {
        max: 26,
        head: true,
        bold: true,
        align: 'right',
        valign: 'middle',
        color: r.level === 3 ? MAIN : INK,
      });
      s.addShape('line', { x: 9.6, y: y + 0.6, w: 3.13, h: 0, line: { color: RULE, width: 0.75 } });
    });
    const body = p.caution || p.reason;
    if (body) {
      k.text(s, p.caution ? '注意点' : '最初にやる理由', [9.6, 4.7, 3.1, 0.4], {
        max: 16,
        bold: true,
        color: p.caution ? WARN : MAIN,
      });
      k.text(s, body, [9.6, 5.15, 3.13, 1.55], { max: 16, min: 12 });
    }
  },
};

export const DESIGNS: Record<DesignId, Design> = { meeting, stage, share, proposal };
