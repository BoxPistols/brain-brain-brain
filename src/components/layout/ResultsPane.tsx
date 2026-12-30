import React, { useState, useRef, useEffect } from 'react';
import {
  Target,
  RefreshCw,
  Search,
  MessageSquarePlus,
  Plus,
  ChevronRight,
  AlertTriangle,
  Eye,
  Download,
  FileText,
  FileSpreadsheet,
  Printer,
  Presentation,
  ChevronDown,
  Loader2,
  Clipboard,
  Check,
} from 'lucide-react';
import { AIResults, DraftKind, Idea, BrainstormMode } from '../../types';
import { pickFirstStep, rankIdeas } from '../../utils/consult';
import { draftId } from '../../hooks/useAI';
import { FirstStepCard } from '../results/FirstStepCard';
import { T } from '../../constants/theme';
import { ResultCard } from '../results/ResultCard';
import { RichText } from '../results/RichText';
import { downloadDeepDivePdf } from '../../utils/report';
import { countStep } from '../../utils/usage';

type DlFormat = 'md' | 'txt' | 'csv' | 'pdf' | 'pdfDl' | 'pptx';

const RESULTS_TITLE: Record<string, string> = {
  strategy: 'AI 戦略分析',
  player: 'AI 実行プラン',
  designer: 'AI デザイン施策',
  sales: '結果',
  marketer: '結果',
};

/** 案ごとの操作。block 0 は最初の結果、1以降は見直した結果 */
interface IdeaHandlers {
  onDrillDown?: (idea: Idea, block: number, index: number) => void;
  drillingDownId?: string | null;
  onDraft?: (
    target: { idea: Idea; block: number; index: number },
    kind: DraftKind,
    label: string,
  ) => void;
  draftingId?: string | null;
  onPatchIdea?: (block: number, index: number, patch: Partial<Idea>) => void;
  messageLabel?: string;
}

interface ResultsPaneProps extends IdeaHandlers {
  loading: boolean;
  results: AIResults | null;
  error: string | null;
  isSeedData: boolean;
  displaySuggestions: string[];
  diving: boolean;
  diveProgress: number;
  onDeepDive: (q: string) => void;
  onClearDeepDives: () => void;
  reviewText: string;
  onReviewTextChange: (text: string) => void;
  refining: boolean;
  refineProgress: number;
  onRefine: () => void;
  onShowPreview?: () => void;
  onDownload?: (format: DlFormat) => void;
  progress?: number;
  mode?: BrainstormMode;
  /** 入口の見本。AIを使う操作は出さない */
  isEntrySample?: boolean;
  /** 新しい相談を始める（見本では、自分の状況で試す） */
  onStartNew?: () => void;
}

const LoadingSkeleton: React.FC<{ progress?: number }> = ({ progress = 0 }) => (
  <div className="space-y-4 animate-pulse">
    <div className={`${T.card} p-5 space-y-3`}>
      <div className="flex items-center justify-between mb-1">
        <div className={`flex items-center gap-2 text-xs font-medium ${T.t2}`}>
          <div className="w-3.5 h-3.5 border-2 border-slate-300 dark:border-slate-600 border-t-brand rounded-full animate-spin" />
          AI分析中…
        </div>
        <span className={`text-xs font-bold tabular-nums ${T.accentTxt}`}>{progress}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
        <div
          className="h-full bg-brand rounded-full transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-3/4 mt-3" />
      <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-full" />
      <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-5/6" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className={`${T.card} p-4 space-y-2`}>
          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-2/3" />
          <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-full" />
          <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/2" />
        </div>
      ))}
    </div>
  </div>
);

const DeepDiveCard: React.FC<{ question: string; answer: string }> = ({ question, answer }) => {
  const [copied, setCopied] = useState(false);
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [isCopying, setIsCopying] = useState(false);

  const handleCopy = async () => {
    if (isCopying) return;
    try {
      setIsCopying(true);
      await navigator.clipboard.writeText(answer);
      countStep('export');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error('Failed to copy text:', err);
    } finally {
      setIsCopying(false);
    }
  };

  const handleSavePdf = async () => {
    if (isSavingPdf) return;
    try {
      setIsSavingPdf(true);
      await downloadDeepDivePdf(question, answer);
      countStep('export');
    } catch (err) {
      console.error('Failed to save PDF:', err);
    } finally {
      setIsSavingPdf(false);
    }
  };

  return (
    <div className={`${T.card} p-5`}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className={`text-xs font-semibold ${T.t1} flex-1`}>{question}</p>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleCopy}
            className={`p-1.5 rounded-md ${T.btnGhost} border-0 transition`}
            title="コピー"
            aria-label="コピー"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Clipboard className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={handleSavePdf}
            disabled={isSavingPdf}
            className={`p-1.5 rounded-md ${T.btnGhost} border-0 transition disabled:opacity-50`}
            title="PDFで保存"
            aria-label="PDFで保存"
          >
            {isSavingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />
            ) : (
              <Printer className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
      <RichText text={answer} />
    </div>
  );
};

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <Target className="w-8 h-8 text-slate-400 mb-3" aria-hidden />
    <p className={`text-sm ${T.t3}`}>入力欄に記入すると、ここに結果が出ます</p>
  </div>
);

const ideaAnchor = (block: number, index: number) => `idea-${block}-${index}`;

const AnalysisBlock: React.FC<{
  results: AIResults;
  handlers: IdeaHandlers;
  diving?: boolean;
  index?: number;
}> = ({ results, handlers, diving = false, index = 0 }) => (
  <div className="space-y-4">
    <div className={`${T.card} p-5`} data-tour="result-understanding">
      {results.keyIssue && (
        <div className="mb-3 p-3 rounded-lg bg-rose-50 dark:bg-rose-900/10 border border-rose-200 dark:border-rose-800/30">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  いちばんの課題
                </span>
                {results.funnelStage && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-brand-50 dark:bg-brand-light/30 text-brand-dark dark:text-white border border-brand-light/30 dark:border-brand-light/40">
                    {results.funnelStage}
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-rose-800 dark:text-rose-200 mt-1 leading-relaxed">
                {results.keyIssue}
              </p>
            </div>
          </div>
        </div>
      )}
      <RichText text={results.understanding} />
    </div>

    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start" data-tour="result-cards">
      {rankIdeas(results.ideas).map(({ idea, index: i }, rank) => (
        <div
          key={`${idea.title}-${i}-${index}`}
          id={ideaAnchor(index, i)}
          className={`scroll-mt-16 min-w-0 ${idea.subIdeas?.length ? 'col-span-full' : ''}`}
        >
          <ResultCard
            idea={idea}
            index={rank}
            onDrillDown={handlers.onDrillDown && (() => handlers.onDrillDown?.(idea, index, i))}
            isDrilling={handlers.drillingDownId === `${index}-${i}`}
            diving={diving || !!handlers.drillingDownId}
            actions={{
              messageLabel: handlers.messageLabel,
              drafting:
                (['message', 'share', 'metrics'] as const).find(
                  (k) => handlers.draftingId === draftId(index, i, k),
                ) ?? null,
              busy: !!handlers.draftingId,
              onDraft:
                handlers.onDraft &&
                ((kind, label) =>
                  handlers.onDraft?.({ idea, block: index, index: i }, kind, label)),
              onPatch: handlers.onPatchIdea && ((patch) => handlers.onPatchIdea?.(index, i, patch)),
            }}
          />
        </div>
      ))}
    </div>
  </div>
);

export const ResultsPane: React.FC<ResultsPaneProps> = ({
  loading,
  results,
  error,
  isSeedData,
  displaySuggestions,
  diving,
  diveProgress,
  onDeepDive,
  onClearDeepDives,
  reviewText,
  onReviewTextChange,
  refining,
  refineProgress,
  onRefine,
  onShowPreview,
  onDownload,
  progress = 0,
  mode = 'strategy',
  isEntrySample = false,
  onStartNew,
  ...handlers
}) => {
  const { drillingDownId } = handlers;
  const [showDlMenu, setShowDlMenu] = useState(false);
  const dlRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showDlMenu) return;
    const close = (e: MouseEvent) => {
      if (dlRef.current && !dlRef.current.contains(e.target as Node)) setShowDlMenu(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [showDlMenu]);

  // スクロール追従（新しい結果が出た時）
  useEffect(() => {
    if (refining || diving) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [refining, diving, results?.refinements?.length, results?.deepDives?.length]);

  if (loading && !results) return <LoadingSkeleton progress={progress} />;
  if (!results) return <EmptyState />;

  const firstStep = pickFirstStep(results);

  const dlOptions: { fmt: DlFormat; label: string; icon: React.ReactNode }[] = [
    {
      fmt: 'pptx',
      label: 'PowerPoint (.pptx)',
      icon: <Presentation className="w-3.5 h-3.5 text-orange-500" />,
    },
    {
      fmt: 'md',
      label: 'Markdown (.md)',
      icon: <FileText className="w-3.5 h-3.5 text-brand dark:text-brand-light" />,
    },
    {
      fmt: 'txt',
      label: 'テキスト (.txt)',
      icon: <FileText className="w-3.5 h-3.5 text-slate-500" />,
    },
    {
      fmt: 'csv',
      label: 'CSV (.csv)',
      icon: <FileSpreadsheet className="w-3.5 h-3.5 text-green-500" />,
    },
    { fmt: 'pdfDl', label: 'PDF (.pdf)', icon: <Download className="w-3.5 h-3.5 text-rose-500" /> },
    {
      fmt: 'pdf',
      label: '印刷プレビュー',
      icon: <Printer className="w-3.5 h-3.5 text-slate-400" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header / Tools */}
      <div className="flex items-center justify-between sticky top-0 z-20 bg-slate-100 dark:bg-slate-950 py-2 -mx-2 px-2 rounded-lg border-b border-slate-200 dark:border-slate-700">
        <h3
          className={`text-xs font-semibold flex items-center gap-1.5 ${
            mode === 'player'
              ? 'text-mode-player dark:text-mode-player-light'
              : mode === 'designer'
                ? 'text-mode-designer dark:text-mode-designer-light'
                : T.accentTxt
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          {RESULTS_TITLE[mode] || 'AI 戦略分析'}
          {isSeedData && (
            <span className="ml-1 px-1.5 py-0.5 rounded text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700/40">
              見本
            </span>
          )}
        </h3>
        <div className="flex items-center gap-1">
          {onStartNew && !isEntrySample && (
            <button
              type="button"
              onClick={onStartNew}
              className={`flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-medium ${T.btnGhost}`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden />
              新しい相談
            </button>
          )}
          {onShowPreview && (
            <button
              onClick={onShowPreview}
              className={`p-2.5 rounded-lg ${T.btnGhost}`}
              title="レポートプレビュー"
              aria-label="レポートプレビュー"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          )}
          {onDownload && (
            <div ref={dlRef} className="relative" data-tour="result-download">
              <button
                onClick={() => setShowDlMenu((s) => !s)}
                className={`flex items-center gap-0.5 p-2.5 rounded-lg ${T.btnGhost}`}
                title="結果をダウンロード"
                aria-label="結果をダウンロード"
              >
                <Download className="w-3.5 h-3.5" />
                <ChevronDown className="w-2.5 h-2.5 opacity-50" />
              </button>
              {showDlMenu && (
                <div
                  className={`absolute right-0 top-full mt-1 z-30 w-44 rounded-lg border shadow-lg ${T.card} py-1`}
                >
                  {dlOptions.map((o) => (
                    <button
                      key={o.fmt}
                      onClick={() => {
                        onDownload(o.fmt);
                        setShowDlMenu(false);
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-xs ${T.t2} hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors`}
                    >
                      {o.icon}
                      {o.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {isEntrySample && (
        <div
          className={`${T.card} p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between`}
        >
          <p className={`text-sm ${T.t1}`}>
            <span className="font-semibold">架空の例です。</span>
            会社も状況も実在しません。
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className={`shrink-0 min-h-[40px] px-4 rounded-lg text-sm font-semibold ${T.btnAccent}`}
          >
            自分の状況で試す
          </button>
        </div>
      )}

      {/* Initial Results Block */}
      <section className="space-y-4">
        {firstStep && (
          <FirstStepCard
            step={firstStep}
            idea={results.ideas[firstStep.ideaIndex]}
            targetId={ideaAnchor(0, firstStep.ideaIndex)}
          />
        )}
        <AnalysisBlock results={results} handlers={handlers} diving={diving} index={0} />
        <p className={`text-xs ${T.t3}`}>
          入力していない数字は仮の値です。業界の目安は会社や領域で大きく変わるので、自社の実績に置き換えて使ってください。
        </p>
      </section>

      {/* History / Refinements */}
      {(results.refinements?.length ?? 0) > 0 && (
        <div className="space-y-8 border-t border-slate-200 dark:border-slate-800 pt-8">
          {results.refinements!.map((r, i) => (
            <section key={i} className="space-y-4 relative">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-3 py-1 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-full border border-emerald-200 dark:border-emerald-800/40 z-10">
                見直し {i + 1}回目
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-900/5 border border-emerald-100 dark:border-emerald-800/20 rounded-xl p-4">
                <p className={`text-xs ${T.t3} mb-3 whitespace-pre-wrap`}>{r.review}</p>
                {r.results ? (
                  <AnalysisBlock
                    results={r.results}
                    handlers={handlers}
                    diving={diving}
                    index={i + 1}
                  />
                ) : (
                  <RichText text={r.answer} />
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Deep dive output (remains at the bottom or contextual) */}
      {results.deepDives && results.deepDives.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h4 className={`text-xs font-semibold ${T.accentTxt} flex items-center gap-1`}>
              <Search className="w-3.5 h-3.5" />
              追加深掘り（{results.deepDives.length}件）
            </h4>
            <button
              onClick={onClearDeepDives}
              className={`text-xs ${T.t3} hover:text-red-500 transition`}
            >
              クリア
            </button>
          </div>
          {results.deepDives.map((dd, i) => (
            <DeepDiveCard key={i} question={dd.question} answer={dd.answer} />
          ))}
        </div>
      )}

      {/* Suggestions & Input area */}
      <div className={`pt-6 space-y-4 ${isEntrySample ? 'hidden' : ''}`}>
        {/* Deep-dive suggestions */}
        <div className={`${T.cardFlat} p-3`} data-tour="dive-suggestions">
          <h4 className={`text-xs font-semibold ${T.t2} mb-2 flex items-center gap-1`}>
            <Search className="w-3 h-3" />
            さらに詳しく聞く
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {displaySuggestions.map((q, i) => (
              <button
                key={i}
                onClick={() => onDeepDive(q)}
                disabled={diving || !!drillingDownId}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border ${T.btnGhost} hover:border-brand-light dark:hover:border-brand-light/50 hover:text-brand dark:hover:text-brand-light disabled:opacity-30 transition`}
              >
                <ChevronRight className="w-3 h-3" />
                {q}
              </button>
            ))}
          </div>
          {diving && (
            <div className="mt-2 space-y-1.5">
              <div className={`flex items-center gap-1.5 text-xs ${T.t3}`}>
                <div className="w-3 h-3 border-2 border-slate-300 dark:border-slate-600 border-t-brand rounded-full animate-spin" />
                分析中 {diveProgress}%
              </div>
              <div className="h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-brand rounded-full transition-all duration-300"
                  style={{ width: `${diveProgress}%` }}
                />
              </div>
            </div>
          )}
          {error && !diving && (
            <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
          )}
        </div>

        {/* Review input */}
        <div className={`${T.cardFlat} p-4`} data-tour="review-input">
          <h4 className={`text-xs font-semibold ${T.t2} mb-2 flex items-center gap-1`}>
            <MessageSquarePlus className="w-3 h-3" />
            結果をもとに見直す
          </h4>
          <textarea
            id="review-text"
            aria-label="見直したいこと"
            value={reviewText}
            onChange={(e) => onReviewTextChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (reviewText.trim() && !refining) onRefine();
              }
            }}
            rows={4}
            placeholder="やってみた結果や、変えたい方向を書いてください"
            className={`${T.inp} !text-base md:!text-sm resize-y mb-2`}
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onRefine}
              disabled={refining || !reviewText.trim()}
              className="relative flex items-center gap-1.5 min-h-[40px] px-4 rounded-lg text-sm font-medium bg-emerald-700 hover:bg-emerald-800 text-white disabled:opacity-60 transition overflow-hidden"
            >
              {refining && (
                <div className="absolute inset-0 bg-white/10">
                  <div
                    className="h-full bg-white/20 transition-all duration-300 ease-out"
                    style={{ width: `${refineProgress}%` }}
                  />
                </div>
              )}
              <span className="relative flex items-center gap-1.5">
                {refining ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    分析中 {refineProgress}%
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3 h-3" />
                    見直す
                  </>
                )}
              </span>
            </button>
            <span className={`text-xs ${T.t3}`}>Cmd/Ctrl + Enter でも実行できます</span>
          </div>
        </div>
      </div>
      {/* フッターDLバー */}
      {onDownload && (
        <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-200 dark:border-slate-800">
          {onShowPreview && (
            <button
              onClick={onShowPreview}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${T.btnGhost} cursor-pointer`}
            >
              <Eye className="w-3.5 h-3.5" /> プレビュー
            </button>
          )}
          <button
            onClick={() => setShowDlMenu((s) => !s)}
            className={`flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-medium cursor-pointer ${T.btnGhost}`}
          >
            <Download className="w-3.5 h-3.5" /> ほかの形式
          </button>
          <button
            onClick={() => onDownload?.('pptx')}
            className={`flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-medium cursor-pointer ${T.btnAccent}`}
          >
            <Presentation className="w-3.5 h-3.5" /> PowerPointで保存
          </button>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
};
