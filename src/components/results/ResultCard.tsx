import React from 'react';
import { Clock, TrendingUp, Search, Loader2 } from 'lucide-react';
import { Idea } from '../../types';
import { ll, priorityC, effortC, impactC } from '../../utils/formatters';
import { RichText } from './RichText';
import { FeasibilityBar } from './FeasibilityBar';
import { IdeaActions, type IdeaActionProps } from './IdeaActions';
import { T } from '../../constants/theme';

interface ResultCardProps {
  idea: Idea;
  /** 表示する番号（0始まり） */
  index: number;
  onDrillDown?: () => void;
  isDrilling?: boolean;
  actions?: IdeaActionProps;
  diving?: boolean;
  depth?: number;
}

export const ResultCard: React.FC<ResultCardProps> = ({
  idea,
  index,
  onDrillDown,
  isDrilling = false,
  actions,
  diving = false,
  depth = 0,
}) => {
  const hasSubs = idea.subIdeas && idea.subIdeas.length > 0;

  return (
    <div className="space-y-3">
      <div className={`${T.card} p-4`}>
        <div className="flex items-start gap-2 mb-2">
          <div
            className={`w-5 h-5 rounded bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center text-xs font-bold ${T.t2} shrink-0`}
          >
            {index + 1}
          </div>
          <h4 className={`text-sm font-semibold ${T.t1} leading-snug flex-1`}>{idea.title}</h4>

          {onDrillDown && !hasSubs && (
            <button
              onClick={onDrillDown}
              disabled={isDrilling || diving}
              className={`p-2 -m-1 rounded-lg ${T.btnGhost} disabled:opacity-60 cursor-pointer`}
              title="この案をさらに分ける"
              aria-label="この案をさらに分ける"
              {...(index === 0 && depth === 0 ? { 'data-tour': 'result-drilldown' } : {})}
            >
              {isDrilling ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        <div className="mb-2.5">
          <RichText text={idea.description} />
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 border-t border-slate-200 dark:border-slate-700">
          {[
            { l: '優先度', v: idea.priority, c: priorityC },
            { l: '工数', v: idea.effort, c: effortC, ico: <Clock className="w-2.5 h-2.5" /> },
            {
              l: 'インパクト',
              v: idea.impact,
              c: impactC,
              ico: <TrendingUp className="w-2.5 h-2.5" />,
            },
          ].map((r) => (
            <div key={r.l} className="flex items-center gap-1.5 text-xs">
              <span className={`flex items-center gap-1 ${T.t3}`}>
                {r.ico}
                {r.l}
              </span>
              <span className={`px-1.5 py-0.5 rounded-full border text-xs font-medium ${r.c(r.v)}`}>
                {ll(r.v)}
              </span>
            </div>
          ))}
        </div>
        {idea.feasibility && <FeasibilityBar f={idea.feasibility} />}
        {actions && <IdeaActions idea={idea} {...actions} />}
      </div>

      {/* Sub-ideas (一段のみ) */}
      {hasSubs && (
        <div className="mt-3 ml-4">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            サブプラン
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {idea.subIdeas!.map((sub, i) => (
              <ResultCard key={`${sub.title}-${i}`} idea={sub} index={i} depth={depth + 1} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
