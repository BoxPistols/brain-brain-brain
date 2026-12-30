import React from 'react';
import { Handshake, Megaphone, LayoutGrid } from 'lucide-react';
import type { BrainstormMode } from '../../types';
import { ENTRY_LABELS, isEntryMode } from '../../constants/entryTasks';

type Entry = 'agent' | 'marketer' | 'other';

const ENTRIES: { key: Entry; label: string; icon: typeof Handshake }[] = [
  { key: 'agent', label: ENTRY_LABELS.agent, icon: Handshake },
  { key: 'marketer', label: ENTRY_LABELS.marketer, icon: Megaphone },
  { key: 'other', label: 'その他の用途', icon: LayoutGrid },
];

interface Props {
  mode: BrainstormMode;
  onChange: (mode: BrainstormMode) => void;
  /** 結果の横に置くときは、幅が足りないのでアイコンを省く */
  narrow: boolean;
}

/** 入口の切り替え。「その他の用途」の中に従来の3モードがある */
export const EntrySwitcher: React.FC<Props> = ({ mode, onChange, narrow }) => {
  const current: Entry = isEntryMode(mode) ? mode : 'other';
  return (
    <div
      role="group"
      aria-label="使う人"
      className="flex gap-1 p-1 mb-4 rounded-lg bg-slate-100 dark:bg-slate-800"
    >
      {ENTRIES.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          type="button"
          aria-pressed={current === key}
          onClick={() => {
            if (key !== current) onChange(key === 'other' ? 'strategy' : key);
          }}
          className={`flex flex-auto items-center justify-center gap-1.5 min-h-[40px] px-1.5 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
            current === key
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          {!narrow && <Icon className="hidden sm:block w-4 h-4 shrink-0" aria-hidden />}
          {label}
        </button>
      ))}
    </div>
  );
};
