import { describe, it, expect } from 'vitest';
import {
  draftPrompt,
  logToContinue,
  readLog,
  patchIdea,
  pickFirstStep,
  rankIdeas,
  reviewFromProgress,
  selectIndustry,
  selectTask,
  startingEntry,
  toEntryForm,
} from '../utils/consult';
import { entrySample } from '../constants/entrySamples';
import { tasksFor } from '../constants/entryTasks';
import { isHRContext } from '../constants/domainContext';
import { parseAIJson } from '../utils/parseAIJson';
import type { AIResults, BrainstormForm, Idea, LogEntry } from '../types';

const form = (p: Partial<BrainstormForm> = {}): BrainstormForm => ({
  projectName: '',
  productService: '',
  teamGoals: '',
  sessionType: 'product',
  customSession: '',
  issues: [{ text: '', detail: '', sub: [] }],
  serviceUrl: '',
  competitors: [],
  kpis: [],
  ...p,
});
const idea = (title: string, p: Partial<Idea> = {}): Idea => ({
  title,
  description: '',
  priority: 'Medium',
  effort: 'Medium',
  impact: 'Medium',
  ...p,
});
const results = (ideas: Idea[], p: Partial<AIResults> = {}): AIResults => ({
  understanding: '',
  ideas,
  ...p,
});

const log = (id: string, r?: AIResults): LogEntry => ({
  id,
  timestamp: '',
  projectName: id,
  model: '',
  depth: 1,
  form: form(),
  results: r,
});

describe('入口の入力', () => {
  it('課題と状況だけで、必須項目がそろう', () => {
    const f = toEntryForm(
      'sales',
      form({ industry: 'hr', taskId: 'scout-reply', situation: ' 返信がない ' }),
    );
    expect(f.productService).toBe('人材紹介サービス');
    expect(f.teamGoals).toBe('スカウト返信率の改善');
    expect(f.issues).toEqual([
      { text: 'スカウトの返信を増やしたい', detail: '返信がない', sub: [] },
    ]);
  });
  it('本人が書いた対象と目標を優先する', () => {
    const f = toEntryForm(
      'marketer',
      form({ taskId: 'more-leads', productService: '会計ソフト', teamGoals: '問い合わせ月30件' }),
    );
    expect(f.productService).toBe('会計ソフト');
    expect(f.teamGoals).toBe('問い合わせ月30件');
  });
  it('その他の用途では何も変えない', () => {
    const f = form({ productService: 'x' });
    expect(toEntryForm('strategy', f)).toBe(f);
  });
  it('課題を選び直すと前の課題の目標は消え、本人の目標は残る', () => {
    expect(selectTask(form({ teamGoals: 'スカウト返信率の改善' }), 'offer-decline').teamGoals).toBe(
      '',
    );
    expect(selectTask(form({ teamGoals: '月3件' }), 'offer-decline').teamGoals).toBe('月3件');
  });
});

describe('まず今週やること', () => {
  const easy = idea('手軽', {
    priority: 'High',
    effort: 'Low',
    description: '方針。例: 明日10人に送る。以上。',
  });
  it('優先度、工数、効果の順に並べ、元の位置を残す', () => {
    const r = rankIdeas([idea('中'), idea('重い', { priority: 'High', effort: 'High' }), easy]);
    expect(r.map((x) => [x.idea.title, x.index])).toEqual([
      ['手軽', 2],
      ['重い', 1],
      ['中', 0],
    ]);
  });
  it('AIの指定が無ければ、案から選んで例を一歩目にする', () => {
    expect(pickFirstStep(results([idea('中'), easy]))).toMatchObject({
      ideaIndex: 1,
      action: '明日10人に送る。',
    });
    expect(pickFirstStep(results([]))).toBeNull();
  });
  it('AIの返答のうち、存在しない案を指すものは捨てる', () => {
    const raw = (i: number) =>
      JSON.stringify({
        understanding: '',
        ideas: [{ title: 'a' }],
        firstStep: { ideaIndex: i, reason: 'r', action: 'a' },
      });
    expect(parseAIJson(raw(0)).firstStep).toEqual({ ideaIndex: 0, reason: 'r', action: 'a' });
    expect(parseAIJson(raw(3)).firstStep).toBeUndefined();
  });
});

describe('継続', () => {
  const done = idea('A', { progress: { status: 'done', note: '返信が3件' } });
  it('最初の結果と見直した結果の、指定した案だけを変える', () => {
    const r = results([idea('A'), idea('B')], {
      refinements: [{ review: '', answer: '', results: results([idea('C')]) }],
    });
    const a = patchIdea(r, 0, 1, { drafts: { share: 'x' } });
    expect(a.ideas[1].drafts?.share).toBe('x');
    expect(a.ideas[0]).toBe(r.ideas[0]);
    const b = patchIdea(r, 1, 0, { drafts: { share: 'y' } });
    expect(b.refinements?.[0].results?.ideas[0].drafts?.share).toBe('y');
    expect(b.ideas[0].drafts).toBeUndefined();
  });
  it('進み具合とメモから見直しの依頼文を作る', () => {
    expect(reviewFromProgress(results([done, idea('B')]))).toContain(
      '- A: 終わった。結果: 返信が3件',
    );
    expect(reviewFromProgress(results([idea('B')]))).toBe('');
  });
  it('進み具合のある相談を優先し、壊れた履歴は飛ばす', () => {
    const newer = log('new', results([idea('B')]));
    const tracked = log('tracked', results([done]));
    expect(logToContinue([log('broken'), newer, tracked])?.id).toBe('tracked');
    expect(logToContinue([log('broken'), newer])?.id).toBe('new');
    expect(logToContinue([])).toBeNull();
  });
  it('文の作成では、状況と案を渡し、数字を事実として書かないよう頼む', () => {
    const f = toEntryForm(
      'sales',
      form({ industry: 'hr', taskId: 'scout-reply', situation: '返信がない' }),
    );
    const p = draftPrompt(idea('1行目を変える'), 'message', 'スカウト文の案', f);
    expect(p).toContain('返信がない');
    expect(p).toContain('1行目を変える');
    expect(p).toContain('仮の値');
  });
});

describe('業種', () => {
  it('対象の初期値は、業種と入口で変わる', () => {
    const service = (mode: 'sales' | 'marketer', p: Partial<BrainstormForm>) =>
      toEntryForm(mode, form({ taskId: 'more-leads', ...p })).productService;
    expect(service('marketer', { industry: 'hr' })).toBe('求人・採用サービス');
    expect(service('marketer', { industry: 'it' })).toBe('IT・SaaSの商品・サービス');
    expect(service('marketer', { industry: 'other', industryName: '建設' })).toBe(
      '建設の商品・サービス',
    );
    expect(service('marketer', { industry: 'other' })).toBe('自社の商品・サービス');
  });
  it('変えた先に同じ課題があれば残し、無ければ外す', () => {
    const shared = form({ industry: 'none', taskId: 'more-leads', teamGoals: '月30件' });
    expect(selectIndustry('marketer', shared, 'hr').taskId).toBe('more-leads');
    const only = form({ industry: 'hr', taskId: 'scout-reply', teamGoals: 'スカウト返信率の改善' });
    expect(selectIndustry('sales', only, 'it')).toMatchObject({ industry: 'it', teamGoals: '' });
    expect(selectIndustry('sales', only, 'it').taskId).toBeUndefined();
  });
  it('その他の用途には、業種を持ち込まない', () => {
    expect(toEntryForm('strategy', form({ industry: 'hr' })).industry).toBeUndefined();
  });
  it('URLの指定、前回の選択、初期値の順に決める', () => {
    expect(startingEntry('', null, null)).toEqual({ mode: 'sales', industry: 'none' });
    expect(startingEntry('', 'marketer', 'it')).toEqual({ mode: 'marketer', industry: 'it' });
    expect(startingEntry('?industry=hr', 'marketer', 'it')).toEqual({
      mode: 'marketer',
      industry: 'hr',
    });
    expect(startingEntry('?industry=hr', 'designer', null)).toEqual({
      mode: 'sales',
      industry: 'hr',
    });
    expect(startingEntry('?entry=marketer', 'sales', null).mode).toBe('marketer');
    expect(startingEntry('?entry=x&industry=y', 'player', 'z')).toEqual({
      mode: 'player',
      industry: 'none',
    });
  });
  it('以前の「紹介エージェント」は、営業と人材紹介として読む', () => {
    expect(startingEntry('', 'agent', null)).toEqual({ mode: 'sales', industry: 'hr' });
    const old = {
      ...log('old'),
      mode: 'agent',
      form: form({ taskId: 'scout-reply', productService: '人材紹介サービス' }),
    } as unknown as LogEntry;
    const read = readLog(old);
    expect(read.mode).toBe('sales');
    expect(read.form).toMatchObject({ industry: 'hr', taskId: 'scout-reply', productService: '' });
  });
  it('モードの無い履歴は、そのまま戦略モードで読む', () => {
    const f = form({ productService: 'x' });
    expect(readLog({ ...log('old'), form: f })).toEqual({ mode: 'strategy', form: f });
  });
});

describe('見本', () => {
  it.each([
    ['sales', 'none'],
    ['sales', 'hr'],
    ['marketer', 'none'],
    ['marketer', 'hr'],
  ] as const)('%s / %s: 課題が実在し、全部の案に3つの文がある', (mode, industry) => {
    const { form: f, results: r } = entrySample(mode, industry);
    expect(tasksFor(mode, industry).some((t) => t.id === f.taskId)).toBe(true);
    expect(r.ideas[r.firstStep!.ideaIndex]).toBeDefined();
    for (const i of r.ideas) {
      expect(Object.keys(i.drafts ?? {}).sort()).toEqual(['message', 'metrics', 'share']);
    }
  });
});

describe('人材業界の判定', () => {
  it.each(['brand戦略', 'Oracle の導入', 'CRM scale', 'cafe'])('%s は一致しない', (s) => {
    expect(isHRContext(s, [])).toBe(false);
  });
  it.each(['CA 15名の会社', '法人営業（RA）', '人材紹介', '求人メディア'])('%s は一致する', (s) => {
    expect(isHRContext(s, [])).toBe(true);
  });
});
