import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Presentation, X } from 'lucide-react';
import { T } from '../../constants/theme';
import { DESIGN_CHOICES, type DesignId } from '../../utils/deck/choices';
import meetingImg from '../../assets/deck/meeting.webp';
import stageImg from '../../assets/deck/stage.webp';
import shareImg from '../../assets/deck/share.webp';
import proposalImg from '../../assets/deck/proposal.webp';

const IMAGES: Record<DesignId, string> = {
  meeting: meetingImg,
  stage: stageImg,
  share: shareImg,
  proposal: proposalImg,
};

interface DeckModalProps {
  initial: DesignId;
  onClose: () => void;
  onSave: (design: DesignId) => Promise<void>;
}

/** PowerPointのデザインを、実際のスライドの見本を見て選ぶ */
export const DeckModal: React.FC<DeckModalProps> = ({ initial, onClose, onSave }) => {
  const [design, setDesign] = useState(initial);
  const [saving, setSaving] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab' || !panel.current) return;
      // 選択中のラジオボタンとボタンの間だけを移動する
      const items = [
        ...panel.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:checked'),
      ];
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0]).focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      before?.focus();
    };
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await onSave(design);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50"
      onClick={onClose}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="deck-title"
        className={`${T.card} w-full max-w-4xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 border-b ${T.div} shrink-0`}
        >
          <h2 id="deck-title" className={`text-base font-bold ${T.t1}`}>
            PowerPointのデザイン
          </h2>
          <button
            onClick={onClose}
            aria-label="閉じる"
            className={`w-9 h-9 flex items-center justify-center rounded-lg ${T.btnGhost}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <fieldset className="overflow-y-auto p-4 grid gap-3 sm:grid-cols-2">
          <legend className={`sr-only ${T.t1}`}>デザインを選ぶ</legend>
          {DESIGN_CHOICES.map(({ id, label, use }) => {
            const on = design === id;
            return (
              <label
                key={id}
                className={`relative block cursor-pointer rounded-xl border p-3 transition focus-within:ring-2 focus-within:ring-brand-light ${
                  on
                    ? 'border-brand dark:border-brand-light bg-brand-50 dark:bg-brand-light/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                }`}
              >
                <input
                  type="radio"
                  name="deck-design"
                  value={id}
                  checked={on}
                  onChange={() => setDesign(id)}
                  className="sr-only"
                />
                <img
                  src={IMAGES[id]}
                  width={960}
                  height={266}
                  alt={`「${label}」の表紙と、案のページの見本`}
                  className="w-full h-auto"
                />
                <span className="mt-2.5 flex items-center gap-2">
                  <span
                    className={`w-5 h-5 shrink-0 rounded-full border flex items-center justify-center ${
                      on
                        ? 'bg-brand border-brand text-white'
                        : 'border-slate-400 dark:border-slate-500'
                    }`}
                  >
                    {on && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span className={`text-sm font-bold shrink-0 ${T.t1}`}>{label}</span>
                  <span className={`text-xs ${T.t3}`}>{use}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t ${T.div} shrink-0`}
        >
          <p className={`text-xs ${T.t3}`}>
            入る内容は同じです。文字や図は、PowerPointで直せます。
          </p>
          <button
            onClick={save}
            disabled={saving}
            className={`ml-auto flex items-center gap-2 px-4 min-h-[44px] rounded-lg text-sm font-bold disabled:opacity-60 ${T.btnAccent}`}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Presentation className="w-4 h-4" />
            )}
            {saving ? '作成中' : 'このデザインで保存'}
          </button>
        </div>
      </div>
    </div>
  );
};
