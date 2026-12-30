import type { BrainstormForm, EntryMode, Industry, SessionType } from '../types';

export interface EntryTask {
  id: string;
  label: string;
  sessionType: SessionType;
  /** 目標の初期値。「詳しく設定」で変えられる */
  goal: string;
  placeholder: string;
  /** 案から作る「相手に送る文」の名前 */
  messageLabel: string;
}

export const ENTRY_LABELS: Record<EntryMode, string> = {
  sales: '営業',
  marketer: 'マーケター',
};

export const INDUSTRY_LABELS: Record<Industry, string> = {
  none: '指定なし',
  hr: '人材紹介',
  it: 'IT・SaaS',
  other: 'その他',
};

/** AIに渡す業種名。指定が無ければ空文字 */
export function industryName(form: BrainstormForm): string {
  if (form.industry === 'hr' || form.industry === 'it') return INDUSTRY_LABELS[form.industry];
  return form.industry === 'other' ? (form.industryName ?? '').trim() : '';
}

/** 対象のサービスが空欄のときに使う名前 */
export function defaultService(mode: EntryMode, form: BrainstormForm): string {
  if (form.industry === 'hr') return mode === 'sales' ? '人材紹介サービス' : '求人・採用サービス';
  const name = industryName(form);
  return name ? `${name}の商品・サービス` : '自社の商品・サービス';
}

const MORE_LEADS: EntryTask = {
  id: 'more-leads',
  label: '登録・問い合わせを増やしたい',
  sessionType: 'marketing',
  goal: '登録・問い合わせ数の増加',
  placeholder: '例: 訪問は増えているのに、登録ページで離れる人が多い',
  messageLabel: '登録ページの文章の案',
};

const SEARCH_VISITS: EntryTask = {
  id: 'search-visits',
  label: '検索からの訪問を増やしたい',
  sessionType: 'marketing',
  goal: '検索からの訪問数の増加',
  placeholder: '例: 記事は多いが、更新が止まっていて順位が下がってきた',
  messageLabel: '記事の見出し構成の案',
};

const CONTENT_LEADS: EntryTask = {
  id: 'content-leads',
  label: '記事や事例を集客につなげたい',
  sessionType: 'marketing',
  goal: '記事・事例からの登録と問い合わせの増加',
  placeholder: '例: 導入事例を公開したが、問い合わせにつながっているか分からない',
  messageLabel: '記事から登録へ案内する文の案',
};

/** どの業種にも合う課題 */
const GENERAL_TASKS: Record<EntryMode, EntryTask[]> = {
  sales: [
    {
      id: 'new-meetings',
      label: '新規の商談を増やしたい',
      sessionType: 'marketing',
      goal: '新規商談数の増加',
      placeholder: '例: 毎週メールと電話で連絡しているが、会ってもらえる会社がほとんどない',
      messageLabel: '最初に送る文の案',
    },
    {
      id: 'proposal-win',
      label: '提案から受注につなげたい',
      sessionType: 'ops',
      goal: '提案後の受注率の改善',
      placeholder: '例: 提案の場では好反応なのに、価格を伝えた後に他社に決まる',
      messageLabel: '提案後に送る文の案',
    },
    {
      id: 'stalled-deals',
      label: '検討が止まった案件を動かしたい',
      sessionType: 'ops',
      goal: '止まった案件の再開',
      placeholder: '例: 「社内で検討します」と言われてから、連絡しても返事がない',
      messageLabel: '再連絡の文の案',
    },
    {
      id: 'repeat-referral',
      label: '既存のお客様の継続や紹介を増やしたい',
      sessionType: 'growth',
      goal: '継続契約と紹介の増加',
      placeholder: '例: 契約の後は問い合わせ対応だけで、更新の直前に解約を伝えられる',
      messageLabel: 'お客様に送る文の案',
    },
  ],
  marketer: [
    MORE_LEADS,
    SEARCH_VISITS,
    {
      id: 'page-response',
      label: '申し込みページの反応を上げたい',
      sessionType: 'cx',
      goal: '申し込みページからの申し込み率の改善',
      placeholder: '例: 広告から訪問はあるが、入力の途中で離れる人が多い',
      messageLabel: '申し込みページの文章の案',
    },
    CONTENT_LEADS,
  ],
};

/** 人材紹介の課題 */
const HR_TASKS: Record<EntryMode, EntryTask[]> = {
  sales: [
    {
      id: 'scout-reply',
      label: 'スカウトの返信を増やしたい',
      sessionType: 'marketing',
      goal: 'スカウト返信率の改善',
      placeholder: '例: 経験者向けに毎週送っているが、返信がほとんどない。文面は全員ほぼ同じ',
      messageLabel: 'スカウト文の案',
    },
    {
      id: 'interview-apply',
      label: '面談から応募につなげたい',
      sessionType: 'ops',
      goal: '面談後の応募率の改善',
      placeholder: '例: 面談では前向きなのに、求人を送った後に連絡が途切れる',
      messageLabel: '面談後に送る文の案',
    },
    {
      id: 'offer-decline',
      label: '内定辞退を減らしたい',
      sessionType: 'cx',
      goal: '内定承諾率の改善',
      placeholder: '例: 他社と迷っていると言われたまま、期限の直前に辞退される',
      messageLabel: '内定者に送る文の案',
    },
    {
      id: 'client-repeat',
      label: '求人を増やし、継続してもらいたい',
      sessionType: 'growth',
      goal: '新規求人の獲得と継続依頼の増加',
      placeholder: '例: 1件決まった後に次の求人が来ない。連絡は担当者まかせ',
      messageLabel: '企業に送る提案文の案',
    },
  ],
  marketer: [
    MORE_LEADS,
    SEARCH_VISITS,
    {
      id: 'job-page-apply',
      label: '求人ページの応募率を上げたい',
      sessionType: 'cx',
      goal: '求人ページの応募率の改善',
      placeholder: '例: 求人票は見られているが、応募ボタンまで進まない',
      messageLabel: '求人ページの文章の案',
    },
    CONTENT_LEADS,
  ],
};

export function tasksFor(mode: EntryMode, industry: Industry | undefined): EntryTask[] {
  return (industry === 'hr' ? HR_TASKS : GENERAL_TASKS)[mode];
}

const ALL_TASKS: Record<EntryMode, EntryTask[]> = {
  sales: [...GENERAL_TASKS.sales, ...HR_TASKS.sales],
  marketer: [...GENERAL_TASKS.marketer, ...HR_TASKS.marketer],
};

export function isDefaultGoal(goal: string): boolean {
  return Object.values(ALL_TASKS)
    .flat()
    .some((t) => t.goal === goal.trim());
}

export function isEntryMode(mode: string | undefined): mode is EntryMode {
  return mode === 'sales' || mode === 'marketer';
}

export function findTask(mode: string | undefined, id: string | undefined): EntryTask | undefined {
  return isEntryMode(mode) ? ALL_TASKS[mode].find((t) => t.id === id) : undefined;
}
