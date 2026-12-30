import React from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import type { LogEntry } from '../../types';
import { STATUS_LABEL, trackedIdeas } from '../../utils/consult';
import { T } from '../../constants/theme';

interface Props {
  log: LogEntry;
  onOpen: () => void;
  onReview: () => void;
}

/** 前回の相談の続き */
export const ContinueCard: React.FC<Props> = ({ log, onOpen, onReview }) => {
  const tracked = trackedIdeas(log.results!);
  return (
    <section
      aria-labelledby="continue-title"
      className={`${T.card} p-4 mb-4 flex flex-col sm:flex-row sm:items-center gap-3`}
    >
      <div className="flex-1 min-w-0">
        <h2 id="continue-title" className={`text-sm font-semibold ${T.t1}`}>
          前回の続き: {log.projectName}
        </h2>
        {tracked.length > 0 ? (
          <ul className="mt-1.5 space-y-1">
            {tracked.slice(0, 3).map((i) => (
              <li key={i.title} className={`flex gap-2 text-xs ${T.t2}`}>
                <span className="shrink-0 font-semibold w-12">
                  {STATUS_LABEL[i.progress!.status]}
                </span>
                <span className="truncate">{i.title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={`mt-1 text-xs ${T.t3}`}>
            {new Date(log.timestamp).toLocaleDateString('ja-JP')}の相談
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpen}
          className={`flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-sm font-medium ${T.btnGhost}`}
        >
          続きを開く
          <ArrowRight className="w-4 h-4" aria-hidden />
        </button>
        {tracked.length > 0 && (
          <button
            type="button"
            onClick={onReview}
            className={`flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-sm font-medium ${T.btnGhost}`}
          >
            <RefreshCw className="w-4 h-4" aria-hidden />
            結果をもとに見直す
          </button>
        )}
      </div>
    </section>
  );
};
