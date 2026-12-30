import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { entrySample } from '../constants/entrySamples';
import type { AIResults, BrainstormForm } from '../types';
import { buildDeck } from '../utils/deck';
import type { IconSet } from '../utils/deckIcons';
import { fit, lineCount, paginate, splitIdea } from '../utils/deckText';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const icons = new Proxy({}, { get: () => PNG }) as IconSet;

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

const open = async (results: AIResults) => {
  const zip = await JSZip.loadAsync(await buildDeck({ name: '相談', form, results }, icons));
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
  it('今週やること、担当の表、作った文、入力した数字が入る', async () => {
    const { results } = entrySample('sales', 'none');
    const { slides, notes } = await open(results);
    expect(slides).toContain('今週やること');
    expect(slides).toContain(results.firstStep!.action.slice(0, 12));
    results.ideas.forEach((d) => expect(slides).toContain(d.title));
    ['担当', '期限', '月4件', '架空の会社A', '相手に送る文'].forEach((t) =>
      expect(slides).toContain(t),
    );
    expect(notes).toContain(results.ideas[0].description.slice(0, 12));
  });

  it('本文は12pt以上で、色はテーマから取る', async () => {
    const { slides, theme } = await open(entrySample('marketer', 'none').results);
    const sizes = [...slides.matchAll(/ sz="(\d+)"/g)].map((m) => Number(m[1]));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(1200);
    expect(slides).toContain('schemeClr val="accent1"');
    expect(theme).toContain('<a:accent1><a:srgbClr val="4F46E5"/></a:accent1>');
    expect(theme).toContain('<a:ea typeface="Meiryo"/>');
  });
});
