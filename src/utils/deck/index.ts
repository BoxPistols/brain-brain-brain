import type { AIResults, BrainstormForm, Idea } from '../../types';

import { mdToTxt } from '../report';
import type { DesignId } from './choices';
import { DESIGNS } from './designs';
import type { DeckIcon, IconSet } from './icons';
import {
  BOTTOM,
  createKit,
  FULL,
  INK,
  LEVEL,
  M,
  MAIN,
  PALE,
  PANEL,
  PAPER,
  ratingsOf,
  RULE,
  SUB,
  TOP,
  type Box,
  type DeckContent,
  type Design,
  type Kit,
} from './kit';
import { lineCount, paginate, sentences, splitIdea } from './text';

const STATUS: Record<string, string> = { todo: 'やる', doing: '実行中', done: '終わった' };

export interface DeckInput {
  name: string;
  form: BrainstormForm;
  results: AIResults;
  design?: DesignId;
  /** 見本のときに、表紙と各ページの下に入れる断り書き */
  sample?: string;
}

/** 配色とフォントをテーマに書き込む */
export const applyTheme = (xml: string, { colors, headFont, bodyFont }: Design): string =>
  Object.entries(colors)
    .reduce(
      (x, [key, val]) =>
        x.replace(
          new RegExp(`<a:${key}>.*?</a:${key}>`),
          `<a:${key}><a:srgbClr val="${val}"/></a:${key}>`,
        ),
      xml,
    )
    .replace(/(<a:majorFont>.*?<a:ea typeface=")"/s, `$1${headFont}"`)
    .replace(/(<a:minorFont>.*?<a:ea typeface=")"/s, `$1${bodyFont}"`);

const contentOf = ({ name, form, results, sample }: DeckInput): DeckContent => {
  const { ideas } = results;
  const first =
    results.firstStep && ideas[results.firstStep.ideaIndex] ? results.firstStep : undefined;
  const issues = form.issues.filter((x) => x.text.trim());
  const issueText = (full: boolean) =>
    issues.map((x) => (full && x.detail ? `${x.text}: ${x.detail}` : `・${x.text}`)).join('\n');
  const own = form.situation?.trim();
  return {
    name,
    service: form.productService,
    date: new Date().toLocaleDateString('ja-JP'),
    sample,
    ideas,
    first,
    actionLabel: first ? '今週やること' : '最初に試す案',
    action: first ? first.action : (ideas[0]?.title ?? ''),
    reasonLabel: first ? '理由' : '内容',
    reason: first
      ? first.reason
      : (sentences(splitIdea(ideas[0]?.description ?? '').body)[0] ?? ''),
    situation: own || issueText(false) || form.teamGoals,
    view: (results.keyIssue || results.understanding).replace(/\n+/g, '\n'),
    notes: `今の状況\n${own || issueText(true) || form.teamGoals}\n\n見立て\n${results.understanding}`,
  };
};

/** 工数とインパクトの図 */
const mapSlide = (k: Kit, ideas: Idea[]) => {
  const quick = ideas.some((d) => d.impact === 'High' && d.effort === 'Low');
  const s = k.slide(
    'CONTENT',
    quick ? '手間が少なく、効果の大きい案から試す' : 'どの案から始めるか',
  );
  const cell = 1.4;
  const wide = 1.95;
  const gx = 1.75;
  const gap = 0.06;
  const cx = (c: number) => gx + c * (wide + gap);
  const cy = (r: number) => TOP + r * (cell + gap);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const far = r + c;
      k.shape(s, [cx(c), cy(r), wide, cell], far === 0 ? MAIN : far === 1 ? PALE : PANEL);
    }
  k.text(s, '先に試す', [cx(0) + 0.15, cy(0) + 0.12, 1.6, 0.3], {
    max: 14,
    bold: true,
    color: k.design.onMain,
  });
  ['高', '中', '低'].forEach((l, r) =>
    k.text(s, l, [gx - 0.45, cy(r), 0.35, cell], { max: 16, valign: 'middle', color: SUB }),
  );
  ['低', '中', '高'].forEach((l, c) =>
    k.text(s, l, [cx(c), cy(3), wide, 0.35], { max: 16, align: 'center', color: SUB }),
  );
  k.text(s, '効果', [M, cy(1), 0.6, cell], { max: 16, bold: true, valign: 'middle' });
  k.text(s, '手間', [gx, cy(3) + 0.32, wide * 3 + gap * 2, 0.32], {
    max: 16,
    bold: true,
    align: 'center',
  });
  const used: Record<string, number> = {};
  ideas.forEach((d, i) => {
    const r = 3 - (LEVEL[d.impact] ?? 2);
    const c = (LEVEL[d.effort] ?? 2) - 1;
    const n = (used[`${r}${c}`] = (used[`${r}${c}`] ?? 0) + 1) - 1;
    const best = r + c === 0;
    const x = cx(c) + 0.15 + (n % 3) * 0.57;
    const y = cy(r) + 0.44 + Math.floor(n / 3) * 0.5;
    if (best) k.number(s, i + 1, x, y, 0.44, PAPER, INK);
    else k.number(s, i + 1, x, y, 0.44);
  });
  const rowH = Math.min(1.25, (BOTTOM - TOP) / ideas.length);
  // 題名の大きさは全部そろえる。1行に収まる最大の大きさ、無理なら14ptで折り返す
  const pt = [20, 19, 18, 17, 16, 15, 14].find((n) =>
    ideas.every((d) => lineCount(d.title, 3.53, n) === 1),
  );
  ideas.forEach((d, i) => {
    const y = TOP + i * rowH;
    const size = Math.min(0.56, rowH - 0.08);
    k.number(s, i + 1, 8.45, y + (rowH - size) / 2, size);
    k.text(s, d.title, [9.2, y, 3.53, rowH - 0.05], {
      max: rowH > 0.6 ? (pt ?? 14) : 12,
      min: 12,
      bold: true,
      valign: 'middle',
    });
  });
};

const ideaSlides = (k: Kit, c: DeckContent) => {
  c.ideas.forEach((d, i) => {
    const isFirst = c.first?.ideaIndex === i;
    const reason = isFirst ? c.first!.reason : '';
    const s = k.slide(
      'IDEA',
      d.title,
      `${d.description}${isFirst ? `\n\n最初の一歩: ${c.first!.action}\n理由: ${reason}` : ''}${
        d.feasibility ? `\n\n実現しやすさ: ${d.feasibility.total} / 100` : ''
      }`,
    );
    k.design.idea(k, s, { no: i + 1, ...splitIdea(d.description), reason, ratings: ratingsOf(d) });

    const subs = d.subIdeas ?? [];
    for (let from = 0; from < subs.length; from += 3) {
      const part = subs.slice(from, from + 3);
      const ss = k.slide(
        'CONTENT',
        `${d.title}を分けた案`,
        part.map((x) => `${x.title}\n${x.description}`).join('\n\n'),
      );
      const w = (FULL - 0.3 * 2) / 3;
      part.forEach((x, n) =>
        k.block(ss, x.title, x.description, [M + n * (w + 0.3), TOP, w, BOTTOM - TOP], {
          fill: PALE,
        }),
      );
    }
    draftSlide(k, d, i);
  });
};

/** 作った文。相手に送る文を大きく、確認する数字を横に置く */
const draftSlide = (k: Kit, d: Idea, i: number) => {
  const { message, share, metrics } = d.drafts ?? {};
  const all = [
    ['相手に送る文', message],
    ['社内共有の文', share],
    ['確認する数字', metrics],
  ].filter(([, t]) => t);
  if (!all.length) return;
  const main = message ?? share;
  const title = message ? 'そのまま使える文' : share ? '社内共有の文' : '確認する数字';
  const side = !!main && !!metrics;
  const s = k.slide(
    side ? 'DRAFT' : 'CONTENT',
    `${i + 1}. ${title}`,
    all.map(([l, t]) => `【${l}】\n${t}`).join('\n\n'),
  );
  const h = BOTTOM - TOP;
  if (!side) {
    k.shape(s, [M, TOP, FULL, h], PANEL);
    k.text(s, main ?? metrics ?? '', [M + 0.4, TOP + 0.35, FULL - 0.8, h - 0.7], {
      max: 18,
      min: 12,
    });
    return;
  }
  k.text(s, main!, [M, TOP, 7.7, h], { max: 16, min: 12 });
  k.icon(s, 'chart', 9.4, 0.62, 0.62, 'light');
  k.text(s, '確認する数字', [10.2, 0.5, 2.5, 0.9], {
    max: 18,
    bold: true,
    valign: 'middle',
    color: PAPER,
  });
  // 「・名前: 見方」の形なら、名前を大きくして分ける
  const items = metrics!
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => /^・?([^:：]{1,24})[:：]\s*(.+)$/.exec(l));
  if (items.length <= 3 && items.every(Boolean)) {
    const step = h / items.length;
    items.forEach((m, n) => {
      k.text(s, m![1], [9.4, TOP + n * step - 0.1, 3.33, 0.6], {
        max: 16,
        bold: true,
        color: PAPER,
        line: 1.3,
        valign: 'bottom',
      });
      k.text(s, m![2], [9.4, TOP + n * step + 0.58, 3.33, step - 0.75], {
        max: 14,
        min: 12,
        color: PAPER,
      });
    });
  } else k.text(s, metrics!, [9.4, TOP, 3.33, h], { max: 14, min: 12, color: PAPER });
};

const table = (k: Kit, title: string, head: string[], rows: string[][], colW: number[]) => {
  const s = k.slide('CONTENT', title);
  const line = (pt: number, color: string) => ({ type: 'solid' as const, pt, color });
  const none = { type: 'none' as const };
  s.addTable(
    [
      head.map((t) => ({
        text: t,
        options: {
          bold: true,
          color: k.design.onMain,
          fill: { color: MAIN },
          border: [none, none, none, none] as [typeof none, typeof none, typeof none, typeof none],
        },
      })),
      ...rows.map((r) =>
        r.map((t, n) => ({
          text: t,
          options: {
            bold: n < 2 && head[0] === '',
            // 罫線は横だけ。縦線を引かないと、書き込む欄が広く見える
            border: [none, none, line(0.75, k.design.colors.accent4), none] as [
              typeof none,
              typeof none,
              ReturnType<typeof line>,
              typeof none,
            ],
          },
        })),
      ),
    ],
    {
      x: M,
      y: TOP,
      w: FULL,
      colW,
      rowH: [0.5, ...rows.map(() => Math.min(0.95, 4 / rows.length))],
      fontSize: 15,
      color: INK,
      valign: 'middle',
    },
  );
  return s;
};

const chunk = <T>(xs: T[], n: number): T[][] =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export const buildDeck = async (input: DeckInput, icons: IconSet): Promise<ArrayBuffer> => {
  const [{ default: PptxGenJS }, { default: JSZip }] = await Promise.all([
    import('pptxgenjs'),
    import('jszip'),
  ]);
  const { name, form, results, sample } = input;
  const design = DESIGNS[input.design ?? 'meeting'];
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'BrainBrainBrain';
  pptx.title = name;
  pptx.theme = { headFontFace: design.headFont, bodyFontFace: design.bodyFont };
  const k = createKit(pptx, design, icons, sample ? `${name}（${sample}）` : name);
  const c = contentOf(input);

  design.cover(k, c);
  design.action(k, c);
  design.situation(k, c);
  if (c.ideas.length > 1) mapSlide(k, c.ideas);
  ideaSlides(k, c);

  // 空欄は配った先で埋めてもらう
  chunk(c.ideas, 7).forEach((part, page) => {
    const s = table(
      k,
      'だれが、いつまでにやるか',
      ['', '案', '担当', '期限', '状況', '結果のメモ'],
      part.map((d, n) => [
        `${page * 7 + n + 1}`,
        d.title,
        '',
        '',
        d.progress ? STATUS[d.progress.status] : '',
        (d.progress?.note ?? '').slice(0, 60),
      ]),
      [0.6, 4.4, 1.6, 1.5, 1.2, 2.83],
    );
    k.text(
      s,
      'AIが作った案です。入力していない数字は仮の値なので、自社の実績に置き換えてください。',
      [M, 6.45, FULL, 0.35],
      { max: 13, min: 12, color: SUB },
    );
  });

  const kpis = (form.kpis || []).filter((x) => x.label.trim() && x.value.trim());
  if (kpis.length) {
    const s = k.slide('CONTENT', '今の数字', kpis.map((x) => `${x.label}: ${x.value}`).join('\n'));
    const shown = kpis.slice(0, 6);
    const cols = shown.length <= 3 ? shown.length : Math.ceil(shown.length / 2);
    const rows = Math.ceil(shown.length / cols);
    const w = (FULL - 0.4 * (cols - 1)) / cols;
    const h = (BOTTOM - TOP) / rows;
    shown.forEach((x, i) => {
      const bx = M + (i % cols) * (w + 0.4);
      const by = TOP + Math.floor(i / cols) * h;
      s.addShape('line', { x: bx, y: by, w, h: 0, line: { color: RULE, width: 1 } });
      k.text(s, x.label, [bx, by + 0.2, w, 0.7], { max: 16, color: SUB });
      k.text(s, x.value, [bx, by + 0.85, w, h - 1], {
        max: 60,
        min: 20,
        bold: true,
        head: true,
        color: design.mainText,
      });
    });
  }
  const comps = (form.competitors || []).filter((x) => x.name.trim());
  chunk(comps, 5).forEach((part) =>
    table(
      k,
      '競合',
      ['会社・サービス', 'メモ', 'URL'],
      part.map((x) => [x.name, x.note ?? '', x.url ?? '']),
      [3.2, 5.4, 3.53],
    ),
  );

  // 追加で聞いたことと、見直し
  const long = (label: string, n: DeckIcon, q: string, a: string) => {
    const area: Box = [M + 4.2, TOP + 0.4, FULL - 4.6, BOTTOM - TOP - 0.7];
    paginate(mdToTxt(a), area[2], area[3], 14).forEach((t, page) => {
      const s = k.slide('CONTENT', `${label}${page ? '（続き）' : ''}`);
      k.shape(s, [M, TOP, 3.6, BOTTOM - TOP], MAIN);
      k.icon(s, n, M + 0.4, TOP + 0.4, 0.7, design.onMain === PAPER ? 'light' : 'dark');
      k.text(s, q, [M + 0.4, TOP + 1.4, 2.8, 3.2], { max: 20, bold: true, color: design.onMain });
      k.text(s, t, area, { max: 14, min: 12 });
    });
  };
  results.deepDives?.forEach((d) => long('詳しく聞いたこと', 'question', d.question, d.answer));
  results.refinements?.forEach((r) => long('見直した内容', 'review', r.review, r.answer));

  const zip = await JSZip.loadAsync(
    (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer,
  );
  const path = 'ppt/theme/theme1.xml';
  zip.file(path, applyTheme(await zip.file(path)!.async('string'), design));
  // 見出しの日本語にも、テーマの見出しフォントを当てる
  await Promise.all(
    Object.keys(zip.files)
      .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
      .map(async (f) =>
        zip.file(
          f,
          (await zip.file(f)!.async('string'))
            .replace(/<a:ea typeface="\+mj-lt"/g, '<a:ea typeface="+mj-ea"')
            .replace(/lang="en-US"/g, 'lang="ja-JP"'),
        ),
      ),
  );
  // 同じ画像は1つにまとめる。アイコンをページごとに持つと、その分だけ容量が増える
  const seen = new Map<string, string>();
  const same = new Map<string, string>();
  for (const f of Object.keys(zip.files).filter((n) => /^ppt\/media\/.+\./.test(n))) {
    const data = await zip.file(f)!.async('base64');
    const first = seen.get(data);
    if (first) {
      same.set(f.replace('ppt/media/', ''), first);
      zip.remove(f);
    } else seen.set(data, f.replace('ppt/media/', ''));
  }
  for (const f of Object.keys(zip.files).filter((n) => /^ppt\/.+\.rels$/.test(n)))
    zip.file(
      f,
      (await zip.file(f)!.async('string')).replace(
        /(\/media\/)([^"]+)/g,
        (_, dir: string, name: string) => dir + (same.get(name) ?? name),
      ),
    );
  // フォルダだけの項目があると、クラウド上で開けないことがある
  for (const [f, entry] of Object.entries(zip.files)) if (entry.dir) delete zip.files[f];
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
};

export const downloadDeck = async (input: DeckInput) => {
  const { loadIcons } = await import('./icons');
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
