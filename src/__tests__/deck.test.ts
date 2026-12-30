import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { entrySample } from '../constants/entrySamples';
import type { AIResults, BrainstormForm } from '../types';
import { buildDeck } from '../utils/deck';
import { DESIGN_CHOICES, type DesignId } from '../utils/deck/choices';
import { DESIGNS } from '../utils/deck/designs';
import type { IconSet } from '../utils/deck/icons';
import { fit, lineCount, paginate, splitIdea } from '../utils/deck/text';
import { mdToHtml } from '../utils/report';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const set = new Proxy({}, { get: () => PNG }) as IconSet['light'];
const icons: IconSet = { light: set, dark: set, paper: PNG, worn: PNG };

const form = {
  projectName: '',
  productService: '勤怠管理の仕組み',
  teamGoals: '新規の商談を増やす',
  sessionType: 'ops',
  customSession: '',
  issues: [{ text: '返事が来ない', detail: '', sub: [] }],
  serviceUrl: '',
  competitors: [{ name: '架空の会社A', url: '', note: '価格が安い' }],
  kpis: [{ label: '商談数', value: '月4件' }],
} as unknown as BrainstormForm;

const open = async (results: AIResults, design?: DesignId) => {
  const zip = await JSZip.loadAsync(
    await buildDeck({ name: '相談', form, results, design }, icons),
  );
  const read = async (re: RegExp) =>
    (
      await Promise.all(
        Object.keys(zip.files)
          .filter((f) => re.test(f))
          .map((f) => zip.file(f)!.async('string')),
      )
    ).join('\n');
  return {
    slides: await read(/slides\/slide\d+\.xml$/),
    notes: await read(/notesSlides\/notesSlide\d+\.xml$/),
    theme: await read(/theme\/theme1\.xml$/),
  };
};

describe('案の説明を分ける', () => {
  it('やること・例・注意点に分ける', () => {
    expect(
      splitIdea(
        '決める人を聞く。例: 「どなたが決めますか。」と聞く。\n\n※聞き方が強いと身構えられる。',
      ),
    ).toEqual({
      body: '決める人を聞く。',
      example: '「どなたが決めますか。」と聞く。',
      caution: '聞き方が強いと身構えられる。',
    });
  });

  it('例しか無いときは、やることに入れる', () => {
    expect(splitIdea('例: 電話する。').body).toBe('電話する。');
  });
});

describe('枠に入る文字', () => {
  it('入らないときは文の切れ目で止め、ノートに続きがあると示す', () => {
    const r = fit('とても長い説明の文がここに入ります。'.repeat(40), 3, 1.5, 16);
    expect(r.cut).toBe(true);
    expect(r.pt).toBe(12);
    expect(r.text).toMatch(/。\n（続きはノートにあります）$/);
    expect(lineCount(r.text, 3, 12)).toBeLessThanOrEqual(6);
  });

  it('ページに分けても文字を捨てない', () => {
    const src =
      Array.from({ length: 60 }, (_, i) => `${i}行目の内容です。`).join('\n') + 'あ'.repeat(900);
    expect(paginate(src, 5, 3, 14).join('').replace(/\n/g, '')).toBe(src.replace(/\n/g, ''));
  });
});

describe('PowerPoint', () => {
  describe.each(DESIGN_CHOICES)('$label のデザイン', ({ id }) => {
    it('どのデザインでも、入る内容は同じ', async () => {
      const { results } = entrySample('sales', 'none');
      const { slides, notes } = await open(results, id);
      expect(slides).toContain('今週やること');
      expect(slides).toContain(results.firstStep!.action.slice(0, 12));
      results.ideas.forEach((d) => {
        const { body, example, caution } = splitIdea(d.description);
        [d.title, body, example, caution].forEach((t) => expect(slides).toContain(t.slice(0, 10)));
      });
      ['担当', '期限', '月4件', '架空の会社A', 'そのまま使える文'].forEach((t) =>
        expect(slides).toContain(t),
      );
      expect(notes).toContain(results.ideas[0].description.slice(0, 12));
    });

    it('文字は12pt以上でスライドの中に収まり、色はテーマから取る', async () => {
      const { slides, theme } = await open(entrySample('marketer', 'none').results, id);
      const sizes = [...slides.matchAll(/ sz="(\d+)"/g)].map((m) => Number(m[1]));
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1200);
      const boxes = [
        ...slides.matchAll(
          /txBox="1".*?<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"/gs,
        ),
      ].map((m) => m.slice(1).map((n) => Number(n) / 914400));
      expect(boxes.length).toBeGreaterThan(10);
      boxes.forEach(([x, y, w, h]) => {
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
        expect(x + w).toBeLessThanOrEqual(13.34);
        expect(y + h).toBeLessThanOrEqual(7.5);
      });
      expect(slides).toContain('schemeClr val="accent1"');
      expect(theme).toContain(`<a:accent1><a:srgbClr val="${DESIGNS[id].colors.accent1}"/>`);
      expect(theme).toContain(`<a:ea typeface="${DESIGNS[id].headFont}"/>`);
    });

    it('色の面と文字の明るさの差が足りる', () => {
      const { colors, onMain } = DESIGNS[id];
      const hex = (name: string) =>
        colors[({ tx1: 'dk1', bg1: 'lt1' }[name] ?? name) as 'dk1' | 'lt1' | 'accent1'];
      const light = (c: string) => {
        const [r, g, b] = [0, 2, 4]
          .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
          .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a: string, b: string) => {
        const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
        return (x + 0.05) / (y + 0.05);
      };
      const pairs: [string, string][] = [
        [hex(onMain), colors.accent1],
        [colors.lt1, colors.accent3],
        [colors.accent2, colors.lt1],
        [colors.dk2, colors.lt2],
        [colors.dk1, colors.accent6],
      ];
      pairs.forEach(([a, b]) => expect(ratio(a, b)).toBeGreaterThanOrEqual(4.5));
    });
  });
});

describe('PDFと印刷', () => {
  it('見出し、箇条書き、表に直す', () => {
    const html = mdToHtml(
      '# 題名\n- 項目\n\n| 優先度 | 工数 |\n|---|---|\n| 高 | 低 |\n\n---\n**太字**の文',
    );
    expect(html).toBe(
      [
        '<h1>題名</h1>',
        '<ul><li>項目</li></ul>',
        '<table><thead><tr><th>優先度</th><th>工数</th></tr></thead><tbody><tr><td>高</td><td>低</td></tr></tbody></table>',
        '<p><strong>太字</strong>の文</p>',
      ].join('\n'),
    );
  });
});

it('提案書は、テーマの色に色味を入れない', () => {
  for (const c of Object.values(DESIGNS.proposal.colors) as string[])
    expect(new Set(c.match(/../g)).size).toBe(1);
});
