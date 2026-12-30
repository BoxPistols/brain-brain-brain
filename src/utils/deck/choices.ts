export type DesignId = 'meeting' | 'stage' | 'share' | 'proposal';

/** 画面の選択肢。見た目の本体は designs.ts に置く */
export const DESIGN_CHOICES: { id: DesignId; label: string; use: string }[] = [
  { id: 'meeting', label: '会議', use: '社内の会議や、上司への説明に' },
  { id: 'stage', label: '投影', use: '画面に映して、話しながら見せるときに' },
  { id: 'share', label: '共有', use: 'チームで回して、読んでもらうときに' },
  { id: 'proposal', label: '提案書', use: 'お客様に渡すときに' },
];

const KEY = 'ai-brainstorm-deck-design';

/** 前回選んだデザイン。無ければ「会議」 */
export const loadDesign = (): DesignId => {
  const saved = localStorage.getItem(KEY);
  return DESIGN_CHOICES.find((d) => d.id === saved)?.id ?? 'meeting';
};
export const saveDesign = (id: DesignId) => localStorage.setItem(KEY, id);
