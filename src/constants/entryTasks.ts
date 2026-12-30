import type { EntryMode, SessionType } from '../types';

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
  agent: '紹介エージェント',
  marketer: 'マーケター',
};

/** 対象のサービスが空欄のときに使う名前 */
export const ENTRY_SERVICE: Record<EntryMode, string> = {
  agent: '人材紹介サービス',
  marketer: '求人・採用サービス',
};

export const ENTRY_TASKS: Record<EntryMode, EntryTask[]> = {
  agent: [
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
    {
      id: 'more-leads',
      label: '登録・問い合わせを増やしたい',
      sessionType: 'marketing',
      goal: '登録・問い合わせ数の増加',
      placeholder: '例: 訪問は増えているのに、登録ページで離れる人が多い',
      messageLabel: '登録ページの文章の案',
    },
    {
      id: 'search-visits',
      label: '検索からの訪問を増やしたい',
      sessionType: 'marketing',
      goal: '検索からの訪問数の増加',
      placeholder: '例: 記事は多いが、更新が止まっていて順位が下がってきた',
      messageLabel: '記事の見出し構成の案',
    },
    {
      id: 'job-page-apply',
      label: '求人ページの応募率を上げたい',
      sessionType: 'cx',
      goal: '求人ページの応募率の改善',
      placeholder: '例: 求人票は見られているが、応募ボタンまで進まない',
      messageLabel: '求人ページの文章の案',
    },
    {
      id: 'content-leads',
      label: '記事や事例を集客につなげたい',
      sessionType: 'marketing',
      goal: '記事・事例からの登録と問い合わせの増加',
      placeholder: '例: 導入事例を公開したが、問い合わせにつながっているか分からない',
      messageLabel: '記事から登録へ案内する文の案',
    },
  ],
};

export function isEntryMode(mode: string | undefined): mode is EntryMode {
  return mode === 'agent' || mode === 'marketer';
}

export function findTask(mode: string | undefined, id: string | undefined): EntryTask | undefined {
  return isEntryMode(mode) ? ENTRY_TASKS[mode].find((t) => t.id === id) : undefined;
}
