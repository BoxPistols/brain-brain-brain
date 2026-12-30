import React from 'react';
import { Flag, ArrowDown } from 'lucide-react';
import type { FirstStep, Idea } from '../../types';
import { T } from '../../constants/theme';

/** 結果の先頭に置く「まず今週やること」 */
export const FirstStepCard: React.FC<{ step: FirstStep; idea: Idea; targetId: string }> = ({
  step,
  idea,
  targetId,
}) => (
  <section
    aria-labelledby="first-step-title"
    className="p-5 rounded-xl border border-brand-light/50 bg-brand-50 dark:bg-brand-light/15"
  >
    <h3
      id="first-step-title"
      className="flex items-center gap-2 text-sm font-semibold text-brand-dark dark:text-white"
    >
      <Flag className="w-4 h-4" aria-hidden />
      まず今週やること
    </h3>
    <p className={`mt-2 text-lg font-semibold leading-snug ${T.t1}`}>{idea.title}</p>
    <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm leading-relaxed sm:grid-cols-[6em_1fr]">
      <dt className={`font-medium ${T.t2}`}>最初の一歩</dt>
      <dd className={T.t1}>{step.action}</dd>
      {step.reason && (
        <>
          <dt className={`font-medium ${T.t2}`}>理由</dt>
          <dd className={T.t1}>{step.reason}</dd>
        </>
      )}
    </dl>
    <a
      href={`#${targetId}`}
      className={`inline-flex items-center gap-1.5 mt-3 min-h-[32px] text-sm font-medium underline underline-offset-2 ${T.accentTxt}`}
    >
      この案の詳細と文案
      <ArrowDown className="w-4 h-4" aria-hidden />
    </a>
  </section>
);
