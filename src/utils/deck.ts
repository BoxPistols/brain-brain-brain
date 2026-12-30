import type { AIResults, BrainstormForm, Idea } from '../types';
import type { DeckIcon, IconSet } from './deckIcons';
import { fit, LINE, lineCount, paginate, splitIdea } from './deckText';
import { ll } from './formatters';
import { mdToTxt } from './report';

/**
 * PowerPoint の配色。色は番号（accent1 など）で指定し、値はテーマに入れる。
 * PowerPoint の「デザイン > バリエーション > 配色」で、全スライドの色を一度に変えられる。
 */
const THEME = {
  dk1: '242424',
  lt1: 'FFFFFF',
  dk2: '595959',
  lt2: 'F4F4F4',
  accent1: '4F46E5', // やること
  accent2: 'B45309', // 注意点
  accent3: '15803D', // 例
  accent4: 'CFCFCF', // 線と、空の目盛り
  accent5: '4F46E5',
  accent6: '15803D',
};
const FONT = 'Meiryo';
const INK = 'tx1';
const SUB = 'tx2';
const PAPER = 'bg1';
const PANEL = 'bg2';
const DO = 'accent1';
const WARN = 'accent2';
const EXAMPLE = 'accent3';
const LINE_COLOR = 'accent4';

const W = 13.33;
const M = 0.6;
const FULL = W - M * 2;
const TOP = 1.5;
const BOTTOM = 6.8;

const LEVEL: Record<string, number> = { Low: 1, Medium: 2, High: 3 };
const STATUS: Record<string, string> = { todo: 'やる', doing: '実行中', done: '終わった' };

export interface DeckInput {
  name: string;
  form: BrainstormForm;
  results: AIResults;
  /** 見本のときに、表紙と各ページの下に入れる断り書き */
  sample?: string;
}

/** 配色とフォントをテーマに書き込む */
export const applyTheme = (xml: string): string =>
  Object.entries(THEME)
    .reduce(
      (x, [key, val]) =>
        x.replace(
          new RegExp(`<a:${key}>.*?</a:${key}>`),
          `<a:${key}><a:srgbClr val="${val}"/></a:${key}>`,
        ),
      xml,
    )
    .replace(/<a:ea typeface=""\/>/g, `<a:ea typeface="${FONT}"/>`);

export const buildDeck = async (
  { name, form, results, sample }: DeckInput,
  icons: IconSet,
): Promise<ArrayBuffer> => {
  const [{ default: PptxGenJS }, { default: JSZip }] = await Promise.all([
    import('pptxgenjs'),
    import('jszip'),
  ]);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'BrainBrainBrain';
  pptx.title = name;
  pptx.theme = { headFontFace: FONT, bodyFontFace: FONT };
  type Slide = ReturnType<typeof pptx.addSlide>;

  const footer = sample ? `${name}（${sample}）` : name;
  pptx.defineSlideMaster({
    title: 'CONTENT',
    background: { color: PAPER },
    objects: [
      {
        placeholder: {
          options: {
            name: 'title',
            type: 'title',
            x: M,
            y: 0.45,
            w: FULL,
            h: 0.75,
            fontSize: 26,
            bold: true,
            color: INK,
            align: 'left',
            valign: 'middle',
            margin: 0,
          },
          text: '',
        },
      },
      {
        text: {
          text: footer,
          options: { x: M, y: 7, w: 10, h: 0.3, fontSize: 12, color: SUB, margin: 0 },
        },
      },
    ],
    slideNumber: { x: W - M - 0.8, y: 7, w: 0.8, h: 0.3, fontSize: 12, color: SUB, align: 'right' },
  });

  // ── 部品 ──
  const slideOf = (title: string, notes?: string) => {
    const s = pptx.addSlide({ masterName: 'CONTENT' });
    s.addText(title, { placeholder: 'title' });
    if (notes) s.addNotes(notes);
    return s;
  };
  const box = (
    s: Slide,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    tint?: number,
  ) =>
    s.addShape('roundRect', {
      x,
      y,
      w,
      h,
      rectRadius: 0.1,
      fill: { color, transparency: tint ?? 0 },
      line: { color, transparency: 100 },
    });
  const icon = (s: Slide, n: DeckIcon, x: number, y: number, d: number, color: string) => {
    s.addShape('ellipse', {
      x,
      y,
      w: d,
      h: d,
      fill: { color },
      line: { color, transparency: 100 },
    });
    s.addImage({ data: icons[n], x: x + d * 0.24, y: y + d * 0.24, w: d * 0.52, h: d * 0.52 });
  };
  const text = (
    s: Slide,
    t: string,
    [x, y, w, h]: [number, number, number, number],
    o: {
      max?: number;
      min?: number;
      color?: string;
      bold?: boolean;
      valign?: 'top' | 'middle';
      oneLine?: boolean;
    } = {},
  ) => {
    const max = o.max ?? 16;
    let f = fit(t, w, h, max, o.min ?? 12);
    // 題名は、少し小さくすれば1行に収まるならそうする
    if (o.oneLine)
      for (let pt = max; pt >= max - 3; pt--)
        if (lineCount(t, w, pt) === 1) {
          f = { ...f, pt };
          break;
        }
    s.addText(f.text, {
      x,
      y,
      w,
      h,
      margin: 0,
      fontSize: f.pt,
      lineSpacing: f.pt * LINE,
      color: o.color ?? INK,
      bold: o.bold,
      valign: o.valign ?? 'top',
      lang: 'ja-JP',
    });
  };
  /** 見出しとアイコンの付いた面 */
  const panel = (
    s: Slide,
    n: DeckIcon,
    label: string,
    body: string,
    [x, y, w, h]: [number, number, number, number],
    color: string,
    o: { solid?: boolean; tint?: boolean; max?: number } = {},
  ) => {
    box(s, x, y, w, h, o.solid || o.tint ? color : PANEL, o.tint ? 90 : 0);
    if (o.solid) s.addImage({ data: icons[n], x: x + 0.3, y: y + 0.3, w: 0.36, h: 0.36 });
    else icon(s, n, x + 0.25, y + 0.25, 0.46, color);
    text(s, label, [x + 0.85, y + 0.25, w - 1.1, 0.46], {
      max: 16,
      bold: true,
      valign: 'middle',
      color: o.solid ? PAPER : color,
    });
    text(s, body, [x + 0.3, y + 0.95, w - 0.6, h - 1.2], {
      max: o.max ?? 16,
      color: o.solid ? PAPER : INK,
    });
  };
  const badge = (s: Slide, n: number, x: number, y: number, d: number) =>
    s.addText(`${n}`, {
      shape: 'ellipse',
      x,
      y,
      w: d,
      h: d,
      margin: 0,
      fill: { color: DO },
      color: PAPER,
      bold: true,
      fontSize: d > 0.5 ? 20 : 14,
      align: 'center',
      valign: 'middle',
    });
  const meter = (s: Slide, label: string, value: string, x: number, y: number, w: number) => {
    text(s, label, [x, y, 1.3, 0.36], { max: 14, valign: 'middle', color: SUB });
    const bw = (w - 1.3 - 0.5 - 0.16) / 3;
    [1, 2, 3].forEach((i) =>
      box(
        s,
        x + 1.3 + (i - 1) * (bw + 0.08),
        y + 0.09,
        bw,
        0.18,
        i <= (LEVEL[value] ?? 0) ? DO : LINE_COLOR,
      ),
    );
    s.addText(ll(value), {
      x: x + w - 0.4,
      y,
      w: 0.4,
      h: 0.36,
      margin: 0,
      fontSize: 14,
      bold: true,
      color: INK,
      align: 'right',
      valign: 'middle',
    });
  };

  // ── 内容 ──
  const ideas = results.ideas;
  const first =
    results.firstStep && ideas[results.firstStep.ideaIndex] ? results.firstStep : undefined;
  const issues = form.issues.filter((x) => x.text.trim());
  const issueText = (full: boolean) =>
    issues.map((x) => (full && x.detail ? `${x.text}: ${x.detail}` : `・${x.text}`)).join('\n');
  const situation = form.situation?.trim() || issueText(false) || form.teamGoals;

  // 表紙。右の3つは目次を兼ねる
  const cover = pptx.addSlide();
  cover.background = { color: PAPER };
  cover.addShape('rect', {
    x: 8.6,
    y: 0,
    w: W - 8.6,
    h: 7.5,
    fill: { color: DO },
    line: { color: DO },
  });
  text(cover, name, [M, 2.1, 7.4, 1.9], { max: 36, min: 20, bold: true, valign: 'middle' });
  text(cover, form.productService, [M, 4.2, 7.4, 0.8], { max: 18, color: SUB });
  text(
    cover,
    `${new Date().toLocaleDateString('ja-JP')}${sample ? `　${sample}` : ''}`,
    [M, 6.7, 7.4, 0.35],
    { max: 14, color: SUB },
  );
  (
    [
      ['status', first ? '今の状況と、今週やること' : '今の状況と、最初に試す案'],
      ['idea', `優先度順の案 ${ideas.length}件`],
      ['list', '担当と期限の表'],
    ] as [DeckIcon, string][]
  ).forEach(([n, label], i) => {
    const y = 2 + i * 1.3;
    cover.addImage({ data: icons[n], x: 9.2, y: y + 0.1, w: 0.5, h: 0.5 });
    text(cover, label, [10, y, 2.9, 0.7], { max: 16, color: PAPER, bold: true, valign: 'middle' });
  });

  // 要約。この1枚だけで話が通じるようにする
  const sum = slideOf(
    '要約',
    `今の状況\n${form.situation?.trim() || issueText(true) || form.teamGoals}\n\n見立て\n${results.understanding}`,
  );
  const cw = 3.75;
  const gap = (FULL - cw * 3) / 2;
  const sumH = 3.4;
  const midW = 4.5;
  const sideW = (FULL - midW - gap * 2) / 2;
  const midX = M + sideW + gap;
  const lastX = midX + midW + gap;
  const lead = (results.keyIssue || results.understanding).replace(/\n+/g, '\n');
  panel(sum, 'status', '今の状況', situation, [M, TOP, sideW, sumH], SUB);
  panel(sum, 'search', '見立て', lead, [midX, TOP, midW, sumH], SUB);
  panel(
    sum,
    'flag',
    first ? '今週やること' : '最初に試す案',
    first ? first.action : (ideas[0]?.title ?? ''),
    [lastX, TOP, sideW, sumH],
    DO,
    { solid: true, max: 18 },
  );
  [midX, lastX].forEach((x) =>
    sum.addShape('rightArrow', {
      x: x - gap / 2 - 0.15,
      y: TOP + sumH / 2 - 0.15,
      w: 0.3,
      h: 0.3,
      fill: { color: DO },
      line: { color: DO },
    }),
  );
  const top = ideas.slice(0, 6);
  const topRows = Math.ceil(top.length / 3);
  const topRowH = topRows > 1 ? 0.8 : 1.2;
  top.forEach((d, i) => {
    const y = TOP + sumH + 0.25 + Math.floor(i / 3) * topRowH;
    const x = M + (i % 3) * (cw + gap);
    badge(sum, i + 1, x, y + (topRowH - 0.52) / 2, 0.52);
    text(sum, d.title, [x + 0.7, y, cw - 0.7, topRowH], {
      max: 16,
      bold: true,
      valign: 'middle',
      oneLine: true,
    });
  });

  // 工数とインパクトの図
  if (ideas.length > 1) {
    const s = slideOf('どの案から始めるか');
    const gx = 1.7;
    const gy = TOP;
    const cellW = 1.85;
    const cellH = 1.5;
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        const best = r === 0 && c === 0;
        box(
          s,
          gx + c * (cellW + 0.08),
          gy + r * (cellH + 0.08),
          cellW,
          cellH,
          best ? DO : PANEL,
          best ? 85 : 0,
        );
      }
    text(s, '先に試す', [gx + 0.12, gy + 0.08, 1.5, 0.3], { max: 12, bold: true, color: DO });
    ['高', '中', '低'].forEach((l, r) =>
      text(s, l, [gx - 0.4, gy + r * (cellH + 0.08), 0.3, cellH], {
        max: 14,
        valign: 'middle',
        color: SUB,
      }),
    );
    ['低', '中', '高'].forEach((l, c) =>
      s.addText(l, {
        x: gx + c * (cellW + 0.08),
        y: gy + 4.76,
        w: cellW,
        h: 0.3,
        margin: 0,
        fontSize: 14,
        color: SUB,
        align: 'center',
      }),
    );
    text(s, 'イン\nパクト', [M, gy + 1.9, 0.65, 0.8], { max: 12, bold: true, valign: 'middle' });
    s.addText('工数', {
      x: gx,
      y: gy + 5.08,
      w: cellW * 3 + 0.16,
      h: 0.28,
      margin: 0,
      fontSize: 12,
      bold: true,
      color: INK,
      align: 'center',
    });
    const used: Record<string, number> = {};
    ideas.forEach((d, i) => {
      const r = 3 - (LEVEL[d.impact] ?? 2);
      const c = (LEVEL[d.effort] ?? 2) - 1;
      const n = (used[`${r}${c}`] = (used[`${r}${c}`] ?? 0) + 1) - 1;
      const step = n % 3;
      badge(
        s,
        i + 1,
        gx + c * (cellW + 0.08) + 0.16 + step * 0.54,
        gy + r * (cellH + 0.08) + 0.42 + Math.floor(n / 3) * 0.5,
        0.46,
      );
    });
    const rowH = Math.min(1.1, 5.1 / ideas.length);
    ideas.forEach((d, i) => {
      const y = gy + i * rowH;
      const dd = Math.min(0.46, rowH - 0.06);
      badge(s, i + 1, 8, y + (rowH - dd) / 2, dd);
      text(s, d.title, [8.65, y, 3, rowH - 0.04], {
        max: 16,
        bold: true,
        valign: 'middle',
        oneLine: true,
      });
      s.addText(`優先度 ${ll(d.priority)}`, {
        shape: 'roundRect',
        rectRadius: 0.08,
        x: 11.75,
        y: y + (rowH - 0.34) / 2,
        w: 0.98,
        h: 0.34,
        margin: 0,
        fontSize: 12,
        bold: true,
        align: 'center',
        valign: 'middle',
        color: d.priority === 'High' ? PAPER : INK,
        fill: { color: d.priority === 'High' ? DO : PANEL },
      });
    });
  }

  // 案ごとに1枚
  const ideaSlide = (d: Idea, i: number) => {
    const p = splitIdea(d.description);
    const isFirst = first?.ideaIndex === i;
    const s = slideOf(
      `${i + 1}. ${d.title}`,
      `${d.description}${isFirst ? `\n\n最初の一歩: ${first.action}\n理由: ${first.reason}` : ''}`,
    );
    const lw = 7.7;
    const rx = M + lw + 0.25;
    const rw = FULL - lw - 0.25;
    const topH = 2.75;
    const by = TOP + topH + 0.25;
    const bh = BOTTOM - by;
    panel(s, 'flag', 'やること', p.body, [M, TOP, lw, p.example ? topH : BOTTOM - TOP], DO, {
      max: p.example ? 18 : 22,
    });
    if (p.example) panel(s, 'idea', '例', p.example, [M, by, lw, bh], EXAMPLE, { tint: true });

    box(s, rx, TOP, rw, topH, PANEL);
    const rows: [string, string][] = [
      ['優先度', d.priority],
      ['工数', d.effort],
      ['インパクト', d.impact],
    ];
    rows.forEach(([l, v], r) =>
      meter(
        s,
        l,
        v,
        rx + 0.3,
        TOP + (d.feasibility ? 0.3 : 0.5) + r * (d.feasibility ? 0.55 : 0.7),
        rw - 0.6,
      ),
    );
    if (d.feasibility)
      text(s, `実現しやすさ ${d.feasibility.total} / 100`, [rx + 0.3, TOP + 2.05, rw - 0.6, 0.4], {
        max: 14,
        bold: true,
      });
    if (p.caution)
      panel(s, 'alert', '注意点', p.caution, [rx, by, rw, bh], WARN, { tint: true, max: 14 });
    else if (isFirst)
      panel(s, 'calendar', '最初にやる理由', first.reason, [rx, by, rw, bh], DO, {
        tint: true,
        max: 14,
      });
    else {
      box(s, rx, by, rw, bh, PANEL);
      text(s, '気づいたこと', [rx + 0.3, by + 0.25, rw - 0.6, 0.4], {
        max: 14,
        bold: true,
        color: SUB,
      });
    }

    d.subIdeas?.length &&
      Array.from({ length: Math.ceil(d.subIdeas.length / 3) }).forEach((_, page) => {
        const part = d.subIdeas!.slice(page * 3, page * 3 + 3);
        const ss = slideOf(
          `${i + 1}. ${d.title}を分けた案`,
          part.map((x) => `${x.title}\n${x.description}`).join('\n\n'),
        );
        part.forEach((x, k) =>
          panel(
            ss,
            'idea',
            x.title,
            x.description,
            [M + k * (cw + gap), TOP, cw, BOTTOM - TOP],
            DO,
          ),
        );
      });

    // 作った文。相手に送る文を大きく、確認する数字を横に置く
    const { message, share, metrics } = d.drafts ?? {};
    if (!message && !share && !metrics) return;
    const all = [
      ['相手に送る文', message],
      ['社内共有の文', share],
      ['確認する数字', metrics],
    ].filter(([, t]) => t);
    const ds = slideOf(
      `${i + 1}. 使う文と数字`,
      all.map(([l, t]) => `【${l}】\n${t}`).join('\n\n'),
    );
    const full: [number, number, number, number] = [M, TOP, FULL, BOTTOM - TOP];
    const main = message ?? share;
    if (main)
      panel(
        ds,
        message ? 'mail' : 'users',
        message ? '相手に送る文' : '社内共有の文',
        main,
        metrics ? [M, TOP, lw, BOTTOM - TOP] : full,
        DO,
        { max: 14 },
      );
    if (metrics)
      panel(
        ds,
        'chart',
        '確認する数字',
        metrics,
        main ? [rx, TOP, rw, BOTTOM - TOP] : full,
        EXAMPLE,
        {
          tint: true,
          max: 14,
        },
      );
  };
  ideas.forEach(ideaSlide);

  // 担当と期限の表。空欄は配った先で埋めてもらう
  for (let from = 0; from < ideas.length; from += 7) {
    const s = slideOf('担当と期限');
    const head = ['', '案', '担当', '期限', '状況', '結果のメモ'].map((t) => ({
      text: t,
      options: { bold: true, color: PAPER, fill: { color: DO } },
    }));
    const rows = ideas
      .slice(from, from + 7)
      .map((d, k) => [
        { text: `${from + k + 1}`, options: { bold: true, align: 'center' as const, color: DO } },
        { text: d.title, options: { bold: true } },
        { text: '' },
        { text: '' },
        { text: d.progress ? STATUS[d.progress.status] : '' },
        { text: (d.progress?.note ?? '').slice(0, 60) },
      ]);
    s.addTable([head, ...rows], {
      x: M,
      y: TOP,
      w: FULL,
      colW: [0.6, 4.4, 1.6, 1.5, 1.2, 2.83],
      rowH: [0.45, ...rows.map(() => Math.min(0.95, 4.3 / rows.length))],
      fontSize: 14,
      color: INK,
      valign: 'middle',
      border: { type: 'solid', pt: 0.75, color: THEME.accent4 },
    });
    text(
      s,
      'AIが作った案です。入力していない数字は仮の値なので、自社の実績に置き換えてください。',
      [M, 6.5, FULL, 0.3],
      {
        max: 12,
        color: SUB,
      },
    );
  }

  // 入力した数字と競合
  const kpis = (form.kpis || []).filter((k) => k.label.trim() && k.value.trim());
  const comps = (form.competitors || []).filter((c) => c.name.trim());
  if (kpis.length) {
    const s = slideOf('今の数字', kpis.map((k) => `${k.label}: ${k.value}`).join('\n'));
    const cols = Math.min(4, Math.max(2, Math.ceil(kpis.length / 2)));
    const w = (FULL - 0.2 * (cols - 1)) / cols;
    kpis.slice(0, 8).forEach((k, i) => {
      const x = M + (i % cols) * (w + 0.2);
      const y = TOP + Math.floor(i / cols) * 2.6;
      box(s, x, y, w, 2.4, PANEL);
      text(s, k.label, [x + 0.3, y + 0.3, w - 0.6, 0.6], { max: 14, color: SUB });
      text(s, k.value, [x + 0.3, y + 1, w - 0.6, 1.1], { max: 32, min: 14, bold: true, color: DO });
    });
  }
  for (let from = 0; from < comps.length; from += 5) {
    const s = slideOf('競合');
    s.addTable(
      [
        ['会社・サービス', 'メモ', 'URL'].map((t) => ({
          text: t,
          options: { bold: true, color: PAPER, fill: { color: DO } },
        })),
        ...comps
          .slice(from, from + 5)
          .map((c) => [
            { text: c.name, options: { bold: true } },
            { text: c.note ?? '' },
            { text: c.url ?? '' },
          ]),
      ],
      {
        x: M,
        y: TOP,
        w: FULL,
        colW: [3.2, 5.4, 3.53],
        fontSize: 13,
        color: INK,
        valign: 'middle',
        border: { type: 'solid', pt: 0.75, color: THEME.accent4 },
      },
    );
  }

  // 追加で聞いたことと、見直し
  const long = (label: string, n: DeckIcon, q: string, a: string) =>
    paginate(mdToTxt(a), FULL - 4.3, 4.6, 14).forEach((t, k) => {
      const s = slideOf(`${label}${k ? '（続き）' : ''}`);
      icon(s, n, M, TOP, 0.7, DO);
      text(s, q, [M, TOP + 0.95, 3.2, 4], { max: 16, bold: true });
      box(s, M + 3.6, TOP, FULL - 3.6, BOTTOM - TOP, PANEL);
      text(s, t, [M + 3.95, TOP + 0.35, FULL - 4.3, 4.6], { max: 14 });
    });
  results.deepDives?.forEach((d) => long('詳しく聞いたこと', 'question', d.question, d.answer));
  results.refinements?.forEach((r) => long('見直した内容', 'review', r.review, r.answer));

  const zip = await JSZip.loadAsync(
    (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer,
  );
  const path = 'ppt/theme/theme1.xml';
  zip.file(path, applyTheme(await zip.file(path)!.async('string')));
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
};

export const downloadDeck = async (input: DeckInput) => {
  const { loadIcons } = await import('./deckIcons');
  const data = await buildDeck(input, await loadIcons());
  const url = URL.createObjectURL(
    new Blob([data], {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `${input.name}_${new Date().toLocaleDateString('sv-SE')}.pptx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
