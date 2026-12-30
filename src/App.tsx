import { useState, useRef, useEffect, useMemo, lazy, Suspense } from 'react';
import { Sparkles, Eye, AlertCircle, GripVertical } from 'lucide-react';

// Hooks
import { useTheme } from './hooks/useTheme';
import { useLogs } from './hooks/useLogs';
import { useBrainstormForm } from './hooks/useBrainstormForm';
import { useAI } from './hooks/useAI';
import { usePanelResize } from './hooks/usePanelResize';

// Components
import { HeaderBar } from './components/layout/HeaderBar';
import { ResultsPane } from './components/layout/ResultsPane';
import { ProjectForm } from './components/form/ProjectForm';
import { PreviewModal } from './components/modals/PreviewModal';
import { LogPanel } from './components/modals/LogPanel';
import { SettingsModal } from './components/modals/SettingsModal';
import { AppHelpModal } from './components/modals/AppHelpModal';
import { AppTour } from './components/tour/AppTour';
import { ResultsTour } from './components/tour/ResultsTour';
import { SupportWidget } from './components/support/SupportWidget';

// Remotion は重いため初回訪問時のみ lazy load
const WelcomeVideoModal = lazy(() =>
  import('./components/remotion/WelcomeVideoModal').then((m) => ({ default: m.WelcomeVideoModal })),
);

// Utils & Constants
import {
  buildReportMd,
  buildReportCsv,
  mdToTxt,
  printReport,
  dlFile,
  downloadPdf,
  downloadPptx,
  downloadPptxHighClass,
} from './utils/report';
import { countStep } from './utils/usage';
import { T } from './constants/theme';
import {
  MODELS,
  isProMode,
  isLocalProvider,
  PROVIDER_DEFAULTS,
  fetchOllamaModels,
  fetchLMStudioModels,
} from './constants/models';
import { FREE_DEPTH, PRO_DEPTH } from './constants/prompts';
import type { LLMProvider } from './types';

export default function App() {
  // Global hooks
  const { isDark, toggleTheme } = useTheme();
  const { ratio, applyRatio, startDrag, startTouchDrag, isDragging, containerRef, activePreset } =
    usePanelResize();

  const {
    logs,
    stgSettings,
    showLogs,
    setShowLogs,
    saveLog,
    deleteLog,
    deleteAllLogs,
    importLogs,
    updateSettings,
  } = useLogs();

  const {
    form,
    setForm,
    dep,
    setDep,
    mode,
    setMode,
    modeSessionTypes,
    usedName,
    setUsedName,
    sesLabel,
    suggestions,
    issueStr,
    getValidProjectName,
    applySeed,
    seedScenarios,
  } = useBrainstormForm();

  const {
    modelId,
    setModelId,
    connStatus,
    setConnStatus,
    runConnTest,
    loading,
    results,
    setResults,
    error,
    reviewText,
    setReviewText,
    refining,
    diving,
    drillingDownId,
    generate,
    refine,
    deepDive,
    drillDownIdea,
    costWarning,
    setCostWarning,
    sessionCost,
    lastUsedModel,
    freeRemaining,
  } = useAI();

  // Handle seed data injection into AI state
  const handleSeed = (index: number) => {
    const { modelId, results } = applySeed(index);
    setModelId(modelId);
    setResults(results);
    setConnStatus({ status: 'idle', msg: '' });
    setIsSeedData(true);
    countStep('sample');
  };

  // API key (persisted in localStorage)
  const [apiKey, setApiKeyState] = useState(() => localStorage.getItem('userApiKey') || '');
  const setApiKey = (key: string) => {
    setApiKeyState(key);
    localStorage.setItem('userApiKey', key);
    if (!isProMode(key) && dep > 3) setDep(3);
  };
  // Provider config (persisted)
  const [provider, setProviderState] = useState<LLMProvider>(() => {
    try {
      return (localStorage.getItem('ai-brainstorm-provider') as LLMProvider) || 'openai';
    } catch {
      return 'openai';
    }
  });
  const [localEndpoint, setLocalEndpointState] = useState(() => {
    try {
      return localStorage.getItem('ai-brainstorm-endpoint') || '';
    } catch {
      return '';
    }
  });
  const [localModels, setLocalModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [localModelId, setLocalModelIdState] = useState(() => {
    try {
      return localStorage.getItem('ai-brainstorm-local-model') || '';
    } catch {
      return '';
    }
  });

  const setProvider = (p: LLMProvider) => {
    setProviderState(p);
    localStorage.setItem('ai-brainstorm-provider', p);
    // エンドポイントが空 or 前プロバイダーのデフォルトなら新プロバイダーのデフォルトに更新
    const prevDefault = PROVIDER_DEFAULTS[provider].endpoint;
    if (!localEndpoint || localEndpoint === prevDefault) {
      const ep = PROVIDER_DEFAULTS[p].endpoint;
      setLocalEndpointState(ep);
      localStorage.setItem('ai-brainstorm-endpoint', ep);
    }
  };
  const setLocalEndpoint = (url: string) => {
    setLocalEndpointState(url);
    localStorage.setItem('ai-brainstorm-endpoint', url);
  };
  const setLocalModelId = (id: string) => {
    setLocalModelIdState(id);
    localStorage.setItem('ai-brainstorm-local-model', id);
  };

  const handleFetchLocalModels = async () => {
    const ep = localEndpoint || PROVIDER_DEFAULTS[provider].endpoint;
    setFetchingModels(true);
    try {
      const models =
        provider === 'ollama' ? await fetchOllamaModels(ep) : await fetchLMStudioModels(ep);
      setLocalModels(models);
      if (models.length > 0 && !localModelId) setLocalModelId(models[0]);
    } catch (e) {
      alert(e instanceof Error ? e.message : '接続エラー');
    } finally {
      setFetchingModels(false);
    }
  };

  const isLocal = isLocalProvider(provider);
  const proMode = isLocal || isProMode(apiKey);
  const effectiveEndpoint = localEndpoint || PROVIDER_DEFAULTS[provider].endpoint;

  // Local UI state
  const [showCfg, setShowCfg] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showWelcomeVideo, setShowWelcomeVideo] = useState(
    () => !localStorage.getItem('ai-brainstorm-welcomed'),
  );
  const [showTour, setShowTour] = useState(false);
  const [showResultsTour, setShowResultsTour] = useState(false);
  const [showPrev, setShowPrev] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [isSeedData, setIsSeedData] = useState(false);
  const [progress, setProgress] = useState(0);
  const [diveProgress, setDiveProgress] = useState(0);
  const [refineProgress, setRefineProgress] = useState(0);
  const handleGenerateRef = useRef<(() => void) | null>(null);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleGenerateRef.current?.();
      }
      if (e.key === 'Escape') {
        if (showLogs) setShowLogs(false);
        else if (showPrev) setShowPrev(false);
        else if (showResultsTour) {
          localStorage.setItem('ai-brainstorm-results-toured', '1');
          setShowResultsTour(false);
        } else if (showTour) {
          localStorage.setItem('ai-brainstorm-visited', '1');
          setShowTour(false);
        } else if (showHelp) setShowHelp(false);
        else if (showCfg) setShowCfg(false);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [showLogs, showPrev, showResultsTour, showTour, showHelp, showCfg]);

  // LLM接続エラー時に設定パネルを自動で開く
  useEffect(() => {
    if (error && /接続できません|APIキー|認証|401|403/i.test(error)) {
      setShowCfg(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [error]);

  // Progress simulation during loading
  useEffect(() => {
    if (!loading) {
      setProgress(0);
      return;
    }
    const dc = proMode ? PRO_DEPTH[dep] : FREE_DEPTH[dep];
    const waitStr = dc?.wait || '1-3分';
    const nums = waitStr.match(/\d+/g)?.map(Number) || [60];
    const estSec = (nums.length > 1 ? (nums[0] + nums[1]) / 2 : nums[0]) * 60;
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      const pct = Math.min(95, (1 - Math.exp((-2.5 * elapsed) / estSec)) * 100);
      setProgress(Math.round(pct));
    }, 300);
    return () => clearInterval(tick);
  }, [loading, dep, proMode]);

  // Deep dive progress
  useEffect(() => {
    if (!diving) {
      setDiveProgress(0);
      return;
    }
    const estSec = proMode ? 60 : 30;
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      setDiveProgress(Math.min(95, Math.round((1 - Math.exp((-2.5 * elapsed) / estSec)) * 100)));
    }, 300);
    return () => clearInterval(tick);
  }, [diving, proMode]);

  // Refine progress
  useEffect(() => {
    if (!refining) {
      setRefineProgress(0);
      return;
    }
    const estSec = proMode ? 60 : 30;
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      setRefineProgress(Math.min(95, Math.round((1 - Math.exp((-2.5 * elapsed) / estSec)) * 100)));
    }, 300);
    return () => clearInterval(tick);
  }, [refining, proMode]);

  // 初回の結果表示時に結果ツアーを自動起動
  const resultsTourTriggered = useRef(false);
  useEffect(() => {
    if (
      results &&
      !resultsTourTriggered.current &&
      !localStorage.getItem('ai-brainstorm-results-toured')
    ) {
      resultsTourTriggered.current = true;
      // 結果のレンダリング完了を待つ
      requestAnimationFrame(() => setShowResultsTour(true));
    }
  }, [results]);

  const cm = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const displaySuggestions = useMemo(
    () => (results?.suggestions?.length ? results.suggestions : suggestions),
    [results?.suggestions, suggestions],
  );
  const providerLabel = isLocal ? PROVIDER_DEFAULTS[provider].label : 'OpenAI';
  const modelLabel = isLocal ? localModelId : cm.label;
  const report = useMemo(
    () => (results ? buildReportMd(usedName, form, results, providerLabel, modelLabel, dep) : null),
    [results, usedName, form, providerLabel, modelLabel, dep],
  );

  const handleGenerate = () => {
    if (!form.productService.trim() || !form.teamGoals.trim()) {
      setShowValidation(true);
      return;
    }
    setShowValidation(false);
    setIsSeedData(false);
    const pn = getValidProjectName();
    setUsedName(pn);
    generate(
      pn,
      form,
      dep,
      sesLabel,
      issueStr,
      (res, prompt) => {
        countStep('result');
        if (stgSettings.autoSave) saveLog(pn, form, res, prompt, modelLabel, dep, mode);
      },
      apiKey,
      provider,
      effectiveEndpoint,
      localModelId,
    );
  };
  handleGenerateRef.current = handleGenerate;

  const handleRefine = () => {
    refine(
      (res, text) => {
        if (stgSettings.autoSave) saveLog(usedName, form, res, text, modelLabel, dep, mode);
      },
      apiKey,
      provider,
      effectiveEndpoint,
      localModelId,
    );
  };

  return (
    <div className={T.page}>
      <div className="max-w-[1920px] mx-auto px-4 py-4 md:px-6 md:py-6 xl:px-10">
        {/* ── Header ── */}
        <HeaderBar
          proMode={proMode}
          modelLabel={cm.label}
          connStatus={connStatus}
          seedScenarios={seedScenarios}
          onSeed={handleSeed}
          activePreset={activePreset}
          onPreset={applyRatio}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onShowHelp={() => setShowHelp(true)}
          onStartTour={() => setShowTour(true)}
          onShowLogs={() => setShowLogs(true)}
          showCfg={showCfg}
          onToggleCfg={() => setShowCfg((s) => !s)}
          lastUsedModel={lastUsedModel}
          freeRemaining={freeRemaining}
        />

        {/* ── Config Panel ── */}
        {showCfg && (
          <SettingsModal
            modelId={modelId}
            setModelId={setModelId}
            connStatus={connStatus}
            setConnStatus={setConnStatus}
            runConnTest={runConnTest}
            apiKey={apiKey}
            setApiKey={setApiKey}
            sessionCost={sessionCost}
            lastUsedModel={lastUsedModel}
            freeRemaining={freeRemaining}
            provider={provider}
            setProvider={setProvider}
            localEndpoint={localEndpoint}
            setLocalEndpoint={setLocalEndpoint}
            localModels={localModels}
            onFetchLocalModels={handleFetchLocalModels}
            localModelId={localModelId}
            setLocalModelId={setLocalModelId}
            fetchingModels={fetchingModels}
          />
        )}

        {/* ══════════ 2-col layout (lg+) ══════════ */}
        <div ref={containerRef} className="flex flex-col lg:flex-row items-start">
          {/* ── LEFT: Form pane ── */}
          <div
            className="w-full lg:sticky lg:top-4 lg:shrink-0 lg:pr-2"
            style={{ flex: `0 0 ${ratio}%` }}
          >
            <div className={`${T.card} p-4 xl:p-5`}>
              <ProjectForm
                form={form}
                setForm={setForm}
                dep={dep}
                setDep={setDep}
                proMode={proMode}
                showValidation={showValidation}
                mode={mode}
                onModeChange={setMode}
                modeSessionTypes={modeSessionTypes}
              />

              {costWarning && (
                <div
                  className={`mb-3 p-2.5 rounded-lg flex items-start gap-2 border ${
                    costWarning.severity === 'critical'
                      ? 'bg-red-50 dark:bg-red-900/15 border-red-200 dark:border-red-700/40'
                      : costWarning.severity === 'warn'
                        ? 'bg-amber-50 dark:bg-amber-900/15 border-amber-200 dark:border-amber-700/40'
                        : 'bg-brand-50 dark:bg-brand-light/15 border-brand-light/30 dark:border-brand-light/40'
                  }`}
                >
                  <AlertCircle
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      costWarning.severity === 'critical'
                        ? 'text-red-500'
                        : costWarning.severity === 'warn'
                          ? 'text-amber-500'
                          : 'text-brand dark:text-brand-light'
                    }`}
                  />
                  <p
                    className={`text-xs flex-1 ${
                      costWarning.severity === 'critical'
                        ? 'text-red-700 dark:text-red-300'
                        : costWarning.severity === 'warn'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-brand-dark dark:text-white'
                    }`}
                  >
                    {costWarning.message}
                  </p>
                  <button
                    onClick={() => setCostWarning(null)}
                    className="text-xs opacity-50 hover:opacity-100"
                  >
                    ✕
                  </button>
                </div>
              )}

              {error && (
                <div className="mb-3 p-2.5 rounded-lg bg-red-50 dark:bg-red-900/15 border border-red-200 dark:border-red-700/40 flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />
                  <div className="text-red-700 dark:text-red-300 text-xs whitespace-pre-wrap">
                    <p>{error}</p>
                    {/接続できません|APIキー|認証|401|403/i.test(error) && (
                      <button
                        onClick={() => {
                          setShowCfg(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="mt-1.5 text-xs font-medium text-brand dark:text-brand-light underline hover:no-underline"
                      >
                        設定パネルを開く
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Submit row */}
              <div className="flex items-center justify-between flex-wrap gap-2 mt-4">
                {usedName && results && (
                  <span className={`text-xs ${T.t3}`}>
                    PJ: <span className={`font-medium ${T.accentTxt}`}>{usedName}</span>
                    {!form.projectName.trim() && <span className="ml-1 opacity-40">(auto)</span>}
                  </span>
                )}
                <div className="ml-auto flex items-center gap-2">
                  {results && (
                    <button
                      onClick={() => setShowPrev(true)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs border ${T.btnGhost}`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      プレビュー
                    </button>
                  )}
                  <button
                    onClick={handleGenerate}
                    disabled={loading}
                    title="Cmd/Ctrl+Enter"
                    data-tour="generate"
                    className={`relative flex items-center gap-1.5 px-5 py-2 rounded-lg font-semibold text-sm text-white shadow-sm disabled:opacity-90 transition-all overflow-hidden ${
                      mode === 'player'
                        ? 'bg-mode-player hover:bg-mode-player-dark shadow-mode-player/20'
                        : mode === 'designer'
                          ? 'bg-mode-designer hover:bg-mode-designer-dark shadow-mode-designer/20'
                          : `${T.btnAccent}`
                    }`}
                  >
                    {loading && (
                      <div className="absolute inset-0 bg-white/10">
                        <div
                          className="h-full bg-white/20 transition-all duration-300 ease-out"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    )}
                    <span className="relative flex items-center gap-1.5">
                      {loading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          分析中 {progress}%
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          {mode === 'player'
                            ? '実行プラン生成'
                            : mode === 'designer'
                              ? 'デザイン施策生成'
                              : '戦略アイデア生成'}
                        </>
                      )}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ── Drag handle ── */}
          <div
            onMouseDown={startDrag}
            onTouchStart={startTouchDrag}
            className={`hidden lg:flex items-center justify-center shrink-0 cursor-col-resize group transition-colors self-stretch ${isDragging ? 'w-1.5 bg-brand/40' : 'w-4 hover:bg-brand/10'}`}
          >
            <GripVertical
              className={`w-3 h-3 transition-colors ${isDragging ? 'text-brand' : 'text-slate-300 dark:text-slate-600 group-hover:text-brand-light'}`}
            />
          </div>

          {/* ── RIGHT: Results pane ── */}
          <div className="w-full lg:pl-2 min-w-0" style={{ flex: 1 }}>
            <ResultsPane
              loading={loading}
              results={results}
              error={error}
              progress={progress}
              isSeedData={isSeedData}
              mode={mode}
              displaySuggestions={displaySuggestions}
              diving={diving}
              diveProgress={diveProgress}
              onDeepDive={(q) => deepDive(q, apiKey, provider, effectiveEndpoint, localModelId)}
              onClearDeepDives={() => setResults((p) => (p ? { ...p, deepDives: [] } : p))}
              reviewText={reviewText}
              onReviewTextChange={setReviewText}
              refining={refining}
              refineProgress={refineProgress}
              onRefine={handleRefine}
              onShowPreview={results ? () => setShowPrev(true) : undefined}
              onDrillDown={(idea, index) =>
                drillDownIdea(idea, index, apiKey, provider, effectiveEndpoint, localModelId)
              }
              drillingDownId={drillingDownId}
              onDownload={
                report && results
                  ? (fmt) => {
                      const ts = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
                      countStep('export');
                      switch (fmt) {
                        case 'md':
                          dlFile(report, `${usedName}_${ts}.md`, 'text/markdown');
                          break;
                        case 'txt':
                          dlFile(mdToTxt(report), `${usedName}_${ts}.txt`, 'text/plain');
                          break;
                        case 'csv':
                          dlFile(
                            buildReportCsv(usedName, form, results, modelLabel, dep),
                            `${usedName}_${ts}.csv`,
                            'text/csv',
                          );
                          break;
                        case 'pdfDl':
                          downloadPdf(report, `${usedName}_${ts}`);
                          break;
                        case 'pptx':
                          downloadPptx(usedName, form, results, modelLabel, dep);
                          break;
                        case 'pptxHc':
                          downloadPptxHighClass(usedName, form, results, modelLabel, dep);
                          break;
                        case 'pdf':
                          printReport(mdToTxt(report), usedName);
                          break;
                      }
                    }
                  : undefined
              }
            />
          </div>
        </div>
      </div>

      {/* Welcome Video & Tour & Modals */}
      {showWelcomeVideo && (
        <Suspense fallback={null}>
          <WelcomeVideoModal
            onClose={() => {
              localStorage.setItem('ai-brainstorm-welcomed', '1');
              setShowWelcomeVideo(false);
            }}
            onStartTour={() => {
              localStorage.setItem('ai-brainstorm-welcomed', '1');
              setShowWelcomeVideo(false);
              // 動画モーダルのアンマウント完了後にツアー開始
              requestAnimationFrame(() => setShowTour(true));
            }}
          />
        </Suspense>
      )}
      <AppTour
        enabled={showTour}
        onExit={() => {
          localStorage.setItem('ai-brainstorm-visited', '1');
          setShowTour(false);
        }}
      />
      <ResultsTour
        enabled={showResultsTour}
        onExit={() => {
          localStorage.setItem('ai-brainstorm-results-toured', '1');
          setShowResultsTour(false);
        }}
      />
      {showHelp && (
        <AppHelpModal
          onClose={() => setShowHelp(false)}
          onStartTour={() => requestAnimationFrame(() => setShowTour(true))}
          onStartVideo={() => setShowWelcomeVideo(true)}
          onStartResultsTour={
            results ? () => requestAnimationFrame(() => setShowResultsTour(true)) : undefined
          }
        />
      )}
      {showPrev && report && (
        <PreviewModal
          md={report}
          pn={usedName}
          onClose={() => setShowPrev(false)}
          onDownload={
            results
              ? (fmt) => {
                  const ts = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
                  countStep('export');
                  switch (fmt) {
                    case 'csv':
                      dlFile(
                        buildReportCsv(usedName, form, results, modelLabel, dep),
                        `${usedName}_${ts}.csv`,
                        'text/csv',
                      );
                      break;
                    case 'pdfDl':
                      downloadPdf(report, `${usedName}_${ts}`);
                      break;
                    case 'pptx':
                      downloadPptx(usedName, form, results, modelLabel, dep);
                      break;
                    case 'pptxHc':
                      downloadPptxHighClass(usedName, form, results, modelLabel, dep);
                      break;
                  }
                }
              : undefined
          }
        />
      )}
      {showLogs && (
        <LogPanel
          logs={logs}
          onClose={() => setShowLogs(false)}
          onDelete={deleteLog}
          onDeleteAll={deleteAllLogs}
          onExportAll={() => {
            const ts = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
            dlFile(JSON.stringify(logs, null, 2), `brainstorm-logs_${ts}.json`, 'application/json');
          }}
          onExportAnswers={() => {
            const ts = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
            const answers = logs.map((l) => ({
              id: l.id,
              projectName: l.projectName,
              timestamp: l.timestamp,
              model: l.model,
              depth: l.depth,
              results: l.results,
            }));
            dlFile(
              JSON.stringify(answers, null, 2),
              `brainstorm-answers_${ts}.json`,
              'application/json',
            );
          }}
          onExportOne={(l) => {
            const ts = new Date(l.timestamp).toISOString().slice(0, 16).replace(/[T:]/g, '-');
            dlFile(
              JSON.stringify(l, null, 2),
              `brainstorm-${l.projectName || l.id}_${ts}.json`,
              'application/json',
            );
          }}
          onImport={importLogs}
          settings={stgSettings}
          onSettings={updateSettings}
        />
      )}

      {/* サポートチャット */}
      <SupportWidget apiKey={apiKey} />
    </div>
  );
}
