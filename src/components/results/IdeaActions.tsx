import React, { useId, useState } from 'react';
import { Check, Clipboard, ChartNoAxesColumn, Loader2, PenLine, Users } from 'lucide-react';
import type { DraftKind, Idea, ProgressStatus } from '../../types';
import { STATUS_LABEL } from '../../utils/consult';
import { countStep } from '../../utils/usage';
import { T } from '../../constants/theme';

export interface IdeaActionProps {
  /** 「相手に送る文」の名前。無ければその文は作らない */
  messageLabel?: string;
  /** 作成中の文 */
  drafting?: DraftKind | null;
  busy?: boolean;
  onDraft?: (kind: DraftKind, label: string) => void;
  /** 無ければ進み具合を出さない（見本） */
  onPatch?: (patch: Partial<Idea>) => void;
}

const STATUSES = Object.keys(STATUS_LABEL) as ProgressStatus[];

export const IdeaActions: React.FC<IdeaActionProps & { idea: Idea }> = ({
  idea,
  messageLabel,
  drafting = null,
  busy = false,
  onDraft,
  onPatch,
}) => {
  const [open, setOpen] = useState<DraftKind | null>(null);
  const [copied, setCopied] = useState(false);
  const noteId = useId();
  const kinds: { kind: DraftKind; label: string; icon: typeof PenLine }[] = [
    ...(messageLabel ? [{ kind: 'message' as const, label: messageLabel, icon: PenLine }] : []),
    { kind: 'share', label: '社内共有の文', icon: Users },
    { kind: 'metrics', label: '確認する数字', icon: ChartNoAxesColumn },
  ];
  const text = open ? idea.drafts?.[open] : undefined;

  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      countStep('export');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      console.error('コピーに失敗しました', e);
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {kinds.map(({ kind, label, icon: Icon }) => {
          const ready = !!idea.drafts?.[kind];
          if (!ready && !onDraft) return null;
          const active = open === kind;
          return (
            <button
              key={kind}
              type="button"
              aria-expanded={active && ready}
              disabled={busy && !ready}
              onClick={() => {
                setOpen(active && ready ? null : kind);
                if (!ready) onDraft?.(kind, label);
              }}
              className={`flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium border transition-colors disabled:opacity-60 ${
                active
                  ? 'border-brand dark:border-brand-light bg-brand-50 dark:bg-brand-light/15 text-brand-dark dark:text-white'
                  : `border-slate-200 dark:border-slate-700 ${T.t2} hover:border-slate-400 dark:hover:border-slate-500`
              }`}
            >
              {drafting === kind ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
              ) : (
                <Icon className="w-3.5 h-3.5" aria-hidden />
              )}
              {drafting === kind ? '作成中' : ready ? label : `${label}を作る`}
            </button>
          );
        })}
      </div>

      {text && (
        <div className="rounded-lg bg-slate-50 dark:bg-slate-800 p-3">
          <p className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${T.t1}`}>
            {text}
          </p>
          <button
            type="button"
            onClick={copy}
            className={`mt-2 flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium ${T.btnGhost}`}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5" aria-hidden />
            ) : (
              <Clipboard className="w-3.5 h-3.5" aria-hidden />
            )}
            {copied ? 'コピーしました' : 'この文をコピー'}
          </button>
        </div>
      )}

      {onPatch && (
        <div>
          <div
            role="group"
            aria-label={`${idea.title}の進み具合`}
            className="flex flex-wrap gap-1.5"
          >
            {STATUSES.map((status) => {
              const active = idea.progress?.status === status;
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onPatch({
                      progress:
                        active && !idea.progress?.note
                          ? undefined
                          : { status, note: idea.progress?.note ?? '' },
                    })
                  }
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'border-emerald-700 dark:border-emerald-400 bg-emerald-50 dark:bg-emerald-400/15 text-emerald-800 dark:text-emerald-200'
                      : `border-slate-200 dark:border-slate-700 ${T.t2} hover:border-slate-400 dark:hover:border-slate-500`
                  }`}
                >
                  {STATUS_LABEL[status]}
                </button>
              );
            })}
          </div>
          {idea.progress && (
            <div className="mt-2">
              <label htmlFor={noteId} className={`block text-xs font-medium ${T.t2} mb-1`}>
                結果のメモ
              </label>
              <textarea
                id={noteId}
                rows={2}
                value={idea.progress.note}
                onChange={(e) => onPatch({ progress: { ...idea.progress!, note: e.target.value } })}
                placeholder="例: 10人に送り、返信が2件。経歴に触れた文面の方が反応が良かった"
                className={`${T.inp} !text-base md:!text-sm resize-y`}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
