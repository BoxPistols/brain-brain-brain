/** 相談（入力 → 結果 → 実行 → 見直し）を組み立てる純粋関数 */
import { WRITING_RULES } from '../constants/writingRules';
import type {
  AIResults,
  BrainstormForm,
  BrainstormMode,
  DraftKind,
  FirstStep,
  Idea,
  Industry,
  Issue,
  LogEntry,
  ProgressStatus,
} from '../types';
import {
  defaultService,
  findTask,
  industryName,
  isDefaultGoal,
  isEntryMode,
  tasksFor,
} from '../constants/entryTasks';

const SCORE = { High: 3, Medium: 2, Low: 1 } as const;

export const STATUS_LABEL: Record<ProgressStatus, string> = {
  todo: 'やる',
  doing: '実行中',
  done: '終わった',
};

/** 課題と今の状況だけの入力を、従来の BrainstormForm に変える。空欄には初期値を入れる */
export function toEntryForm(mode: BrainstormMode, form: BrainstormForm): BrainstormForm {
  if (!isEntryMode(mode)) {
    return form.industry ? { ...form, industry: undefined, industryName: undefined } : form;
  }
  const task = findTask(mode, form.taskId);
  if (!task) return form;
  return {
    ...form,
    productService: form.productService.trim() || defaultService(mode, form),
    teamGoals: form.teamGoals.trim() || task.goal,
    sessionType: task.sessionType,
    issues: [{ text: task.label, detail: (form.situation ?? '').trim(), sub: [] }],
  };
}

/** 課題を選び直す。前の課題の目標が残っていれば消し、本人が書いた目標は残す */
export function selectTask(form: BrainstormForm, taskId: string): BrainstormForm {
  return { ...form, taskId, teamGoals: isDefaultGoal(form.teamGoals) ? '' : form.teamGoals };
}

/** 業種を変える。変えた先に同じ課題が無ければ、課題の選択を外す */
export function selectIndustry(
  mode: BrainstormMode,
  form: BrainstormForm,
  industry: Industry,
): BrainstormForm {
  const next = { ...form, industry };
  const keep = isEntryMode(mode) && tasksFor(mode, industry).some((t) => t.id === form.taskId);
  if (keep) return next;
  return {
    ...next,
    taskId: undefined,
    teamGoals: isDefaultGoal(form.teamGoals) ? '' : form.teamGoals,
  };
}

const MODES: BrainstormMode[] = ['sales', 'marketer', 'strategy', 'player', 'designer'];
const INDUSTRIES: Industry[] = ['none', 'hr', 'it', 'other'];
const pick = <V extends string>(list: V[], value: string | null | undefined): V | undefined =>
  list.find((v) => v === value);

/** 最初に開くモードと業種。URLの指定、前回の選択、初期値の順に決める */
export function startingEntry(
  search: string,
  savedMode: string | null,
  savedIndustry: string | null,
): { mode: BrainstormMode; industry: Industry } {
  const params = new URLSearchParams(search);
  const entry = params.get('entry');
  const urlMode = isEntryMode(entry ?? undefined) ? (entry as BrainstormMode) : undefined;
  const urlIndustry = pick(['hr', 'it'] as Industry[], params.get('industry'));

  const wasAgent = savedMode === 'agent';
  const saved = wasAgent ? 'sales' : pick(MODES, savedMode);
  // 業種は入口のモードにしか無いので、業種だけの指定なら営業かマーケターで開く
  const mode = urlMode ?? (urlIndustry && !isEntryMode(saved) ? 'sales' : (saved ?? 'sales'));
  const industry = urlIndustry ?? pick(INDUSTRIES, savedIndustry) ?? (wasAgent ? 'hr' : 'none');
  return { mode, industry };
}

/** 履歴のモードと入力を、今の形に直す */
export function readLog(log: LogEntry): { mode: BrainstormMode; form: BrainstormForm } {
  const savedMode: string | undefined = log.mode;
  const mode = savedMode === 'agent' ? 'sales' : (pick(MODES, savedMode) ?? 'strategy');
  if (!isEntryMode(mode)) return { mode, form: log.form };
  // 業種の無い履歴は、課題が人材紹介向けだけだった頃のもの
  const form: BrainstormForm = { ...log.form, industry: log.form.industry ?? 'hr' };
  // 自動で入れた名前は空欄に戻し、業種を変えたときに残らないようにする
  const isDefault = form.productService === defaultService(mode, form);
  return { mode, form: isDefault ? { ...form, productService: '' } : form };
}

export function issuesToText(issues: Issue[]): string {
  return issues
    .filter((x) => x.text.trim())
    .map((x) => {
      let s = x.text;
      if (x.detail) s += `（${x.detail}）`;
      const sub = (x.sub ?? []).filter(Boolean);
      if (sub.length) s += ': ' + sub.join(', ');
      return s;
    })
    .join(' / ');
}

/** 優先度が高く、工数が小さく、効果が大きい順。元の位置は index に残す */
export function rankIdeas(ideas: Idea[]): { idea: Idea; index: number }[] {
  return ideas
    .map((idea, index) => ({ idea, index }))
    .sort(
      (a, b) =>
        SCORE[b.idea.priority] - SCORE[a.idea.priority] ||
        SCORE[a.idea.effort] - SCORE[b.idea.effort] ||
        SCORE[b.idea.impact] - SCORE[a.idea.impact] ||
        a.index - b.index,
    );
}

/** 説明の中の「例: 」の文を最初の一歩として使う。無ければ最初の文 */
function actionFrom(description: string): string {
  const example = description.match(/例[:：]\s*([^。\n]+。?)/);
  return (example?.[1] ?? description.match(/^[^。\n]+。?/)?.[0] ?? description).trim();
}

export function pickFirstStep(results: AIResults): FirstStep | null {
  if (results.firstStep && results.ideas[results.firstStep.ideaIndex]) return results.firstStep;
  const top = rankIdeas(results.ideas)[0];
  if (!top) return null;
  const { priority, effort } = top.idea;
  const reason =
    priority === 'High' && effort === 'Low'
      ? '優先度が高く、少ない工数で始められるため'
      : priority === 'High'
        ? '優先度がもっとも高いため'
        : 'この中で優先度と工数のつり合いがよいため';
  return { ideaIndex: top.index, reason, action: actionFrom(top.idea.description) };
}

/** block 0 は最初の結果、1以降は見直した結果 */
export function patchIdea(
  results: AIResults,
  block: number,
  index: number,
  patch: Partial<Idea>,
): AIResults {
  const patched = (ideas: Idea[]) => ideas.map((x, i) => (i === index ? { ...x, ...patch } : x));
  if (block === 0) return { ...results, ideas: patched(results.ideas) };
  return {
    ...results,
    refinements: results.refinements?.map((r, i) =>
      i === block - 1 && r.results
        ? { ...r, results: { ...r.results, ideas: patched(r.results.ideas) } }
        : r,
    ),
  };
}

function allIdeas(results: AIResults): Idea[] {
  return [...results.ideas, ...(results.refinements ?? []).flatMap((r) => r.results?.ideas ?? [])];
}

export function trackedIdeas(results: AIResults): Idea[] {
  return allIdeas(results).filter((i) => i.progress);
}

/** 進み具合とメモを、見直しの依頼文にする */
export function reviewFromProgress(results: AIResults): string {
  const lines = trackedIdeas(results).map((i) => {
    const note = i.progress!.note.trim();
    return `- ${i.title}: ${STATUS_LABEL[i.progress!.status]}${note ? `。結果: ${note}` : ''}`;
  });
  if (!lines.length) return '';
  return `実行した結果をもとに、次にやることを見直してください。\n${lines.join('\n')}`;
}

export function canOpen(log: LogEntry): boolean {
  return Array.isArray(log.results?.ideas) && !!log.form;
}

/** 最初の画面に出す相談。進み具合を付けたものを優先し、無ければ一番新しいもの */
export function logToContinue(logs: LogEntry[]): LogEntry | null {
  const usable = logs.filter(canOpen);
  return usable.find((l) => trackedIdeas(l.results!).length > 0) ?? usable[0] ?? null;
}

const DRAFT_RULES: Record<DraftKind, string> = {
  message:
    'そのまま使える文章を1つ書く。宛名や会社名など分からない所は［相手の名前］［会社名］のように角かっこで示す。300字程度',
  share:
    '社内のチャットに貼る文章を1つ書く。何をするか、理由、期限、頼みたいことの順にする。250字程度',
  metrics:
    '確認する数字を3つ、箇条書きで書く。それぞれに、どこで分かるか、いつ見るか、どうなったら続けるか・やめるかを添える',
};

export function draftPrompt(
  idea: Idea,
  kind: DraftKind,
  label: string,
  form: BrainstormForm | null,
): string {
  const context = form
    ? `${industryName(form) ? `業種: ${industryName(form)}\n` : ''}対象: ${form.productService}\n目標: ${form.teamGoals}\n状況: ${issuesToText(form.issues)}\n`
    : '';
  return `${context}
【実行する案】
${idea.title}
${idea.description}

【依頼】「${label}」を作ってください。
- ${DRAFT_RULES[kind]}
- 入力に無い実績や数字を事実として書かない。必要なら「（仮の値）」と付ける
- 前置きや解説は書かず、本文だけを返す

${WRITING_RULES}`;
}
