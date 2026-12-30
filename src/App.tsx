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
import { AppFooter } from './components/layout/AppFooter';
import { ContinueCard } from './components/layout/ContinueCard';
import { EntrySwitcher } from './components/form/EntrySwitcher';
import { EntryForm } from './components/form/EntryForm';
import { ProjectForm } from './components/form/ProjectForm';
import { DeckModal } from './components/modals/DeckModal';
import { PreviewModal } from './components/modals/PreviewModal';
import { LogPanel } from './components/modals/LogPanel';
import { SettingsModal } from './components/modals/SettingsModal';
import { AppHelpModal } from './components/modals/AppHelpModal';
import { AppTour } from './components/tour/AppTour';
import { ResultsTour } from './components/tour/ResultsTour';
import { SupportWidget } from './components/support/SupportWidget';

// Remotion は重いため、ヘルプから開いたときだけ読み込む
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
} from './utils/report';
import { downloadDeck } from './utils/deck';
import { loadDesign, saveDesign, type DesignId } from './utils/deck/choices';
import { closeSample, countStep } from './utils/usage';
import { logToContinue, patchIdea, reviewFromProgress } from './utils/consult';
import { findTask, isEntryMode } from './constants/entryTasks';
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
import type { BrainstormMode, Idea, Industry, LLMProvider, LogEntry } from './types';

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
    updateLog,
    deleteLog,
    deleteAllLogs,
    importLogs,
    updateSettings,
  } = useLogs();

  const {
    form,
    effForm,
    isEntry,
    applyEntrySample,
    restoreLog,
    resetForm,
    setForm,
    dep,
    setDep,
    mode,
    setMode,
    setIndustry,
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
    restore,
    createDraft,
    draftingId,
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

  /** 開いている相談の履歴ID。見本や、保存しない設定のときは null */
  const [currentLogId, setCurrentLogId] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const continueLog = useMemo(() => logToContinue(logs), [logs]);

  // 深掘り・見直し・進み具合を、同じ履歴に残す
  useEffect(() => {
    if (currentLogId && results) updateLog(currentLogId, results);
  }, [currentLogId, results, updateLog]);

  /** 結果の先頭を見せる。携帯では入力欄の下にあるため */
  const revealResults = () =>
    requestAnimationFrame(() => {
      if (window.innerWidth < 1024) resultsRef.current?.scrollIntoView({ block: 'start' });
      else window.scrollTo({ top: 0 });
    });

  const openSample = (opened: ReturnType<typeof applyEntrySample>) => {
    setCurrentLogId(null);
    restore(opened.form, opened.results);
    setConnStatus({ status: 'idle', msg: '' });
    setIsSeedData(true);
    setShowValidation(false);
    countStep('sample');
    revealResults();
  };
  const handleSeed = (index: number) => {
    const seed = applySeed(index);
    setModelId(seed.modelId);
    openSample(seed);
  };

  const handleOpenLog = (log: LogEntry, review = false) => {
    if (!log.results) return;
    restoreLog(log);
    restore(log.form, log.results);
    setCurrentLogId(log.id);
    setIsSeedData(false);
    closeSample();
    setShowLogs(false);
    if (!review) {
      revealResults();
      return;
    }
    setReviewText(reviewFromProgress(log.results));
    requestAnimationFrame(() => {
      const field = document.getElementById('review-text');
      field?.scrollIntoView({ block: 'center' });
      field?.focus({ preventScroll: true });
    });
  };

  const closeResults = () => {
    restore(null, null);
    setCurrentLogId(null);
    setIsSeedData(false);
    setShowValidation(false);
    closeSample();
    window.scrollTo({ top: 0 });
  };
  const saveDeck = async (design: DesignId) => {
    if (!results) return;
    saveDesign(design);
    countStep('export');
    try {
      await downloadDeck({
        design,
        name: usedName,
        form: effForm,
        results,
        sample: isSeedData ? (isEntry ? '見本。会社も状況も架空です' : '見本') : undefined,
      });
      setShowDeck(false);
    } catch (e) {
      console.error('PowerPointの作成に失敗しました', e);
      alert('PowerPointを作れませんでした。もう一度押すか、ほかの形式で保存してください。');
    }
  };

  const handleStartNew = () => {
    resetForm(!isSeedData);
    closeResults();
  };
  const handleModeChange = (next: BrainstormMode) => {
    if (isEntryMode(next) !== isEntry || isEntryMode(next)) closeResults();
    if (isSeedData && isEntry) resetForm(false);
    setMode(next);
  };
  const handleIndustryChange = (next: Industry) => {
    closeResults();
    if (isSeedData) resetForm(false);
    setIndustry(next);
  };
  const handlePatchIdea = (block: number, index: number, patch: Partial<Idea>) =>
    setResults((p) => (p ? patchIdea(p, block, index, patch) : p));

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
  const [showWelcomeVideo, setShowWelcomeVideo] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [showResultsTour, setShowResultsTour] = useState(false);
  const [showPrev, setShowPrev] = useState(false);
  const [showDeck, setShowDeck] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [isSeedData, setIsSeedData] = useState(false);
  const [progress, setProgress] = useState(0);
  const [diveProgress, setDiveProgress] = useState(0);
  const [refineProgress, setRefineProgress] = useState(0);
  const handleGenerateRef = useRef<(() => void) | null>(null);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // 見直しやメモの入力中に、新しい生成を始めない
      const target = e.target as HTMLElement;
      const inForm = target === document.body || !!target.closest('[data-pane="form"]');
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.isComposing && inForm) {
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

  const cm = MODELS.find((m) => m.id === modelId) || MODELS[0];
  const displaySuggestions = useMemo(
    () => (results?.suggestions?.length ? results.suggestions : suggestions),
    [results?.suggestions, suggestions],
  );
  const providerLabel = isLocal ? PROVIDER_DEFAULTS[provider].label : 'OpenAI';
  const modelLabel = isLocal ? localModelId : cm.label;
  const report = useMemo(
    () =>
      results ? buildReportMd(usedName, effForm, results, providerLabel, modelLabel, dep) : null,
    [results, usedName, effForm, providerLabel, modelLabel, dep],
  );

  const handleGenerate = () => {
    if (loading) return;
    const ready = isEntry
      ? !!findTask(mode, form.taskId) && !!form.situation?.trim()
      : !!form.productService.trim() && !!form.teamGoals.trim();
    if (!ready) {
      setShowValidation(true);
      return;
    }
    setShowValidation(false);
    setIsSeedData(false);
    setCurrentLogId(null);
    const pn = getValidProjectName();
    setUsedName(pn);
    revealResults();
    generate(
      pn,
      effForm,
      dep,
      sesLabel,
      issueStr,
      (res, prompt) => {
        countStep('result');
        if (stgSettings.autoSave) {
          setCurrentLogId(saveLog(pn, effForm, res, prompt, modelLabel, dep, mode));
        }
      },
      apiKey,
      provider,
      effectiveEndpoint,
      localModelId,
      mode,
    );
  };
  handleGenerateRef.current = handleGenerate;

  const handleRefine = () => {
    refine(
      (res, text) => {
        // 履歴のある相談は同じ履歴に残る。見本から見直したときだけ新しく保存する
        if (stgSettings.autoSave && !currentLogId) {
          setCurrentLogId(saveLog(usedName, effForm, res, text, modelLabel, dep, mode));
        }
      },
      apiKey,
      provider,
      effectiveEndpoint,
      localModelId,
    );
  };

  const messageLabel = findTask(mode, form.taskId)?.messageLabel;
  /** 結果が出るまでは、入力だけを中央に置く */
  const startOnly = isEntry && !results && !loading;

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
          expert={!isEntry}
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
        <div
          ref={containerRef}
          className={startOnly ? 'max-w-4xl mx-auto' : 'flex flex-col lg:flex-row items-start'}
        >
          {/* ── LEFT: Form pane ── */}
          <div
            data-pane="form"
            className={startOnly ? 'w-full' : 'w-full lg:sticky lg:top-4 lg:shrink-0 lg:pr-2'}
            style={startOnly ? undefined : { flex: `0 0 ${ratio}%` }}
          >
            {startOnly && continueLog && (
              <ContinueCard
                log={continueLog}
                onOpen={() => handleOpenLog(continueLog)}
                onReview={() => handleOpenLog(continueLog, true)}
              />
            )}
            <div className={`${T.card} p-4 xl:p-5`}>
              <EntrySwitcher mode={mode} onChange={handleModeChange} narrow={!startOnly} />
              {isEntryMode(mode) ? (
                <EntryForm
                  mode={mode}
                  form={form}
                  setForm={setForm}
                  onIndustryChange={handleIndustryChange}
                  dep={dep}
                  setDep={setDep}
                  proMode={proMode}
                  showValidation={showValidation}
                  narrow={!startOnly}
                />
              ) : (
                <ProjectForm
                  form={form}
                  setForm={setForm}
                  dep={dep}
                  setDep={setDep}
                  proMode={proMode}
                  showValidation={showValidation}
                  mode={mode}
                  onModeChange={handleModeChange}
                  modeSessionTypes={modeSessionTypes}
                />
              )}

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
                {usedName && results && !isEntry && (
                  <span className={`text-xs ${T.t3}`}>
                    PJ: <span className={`font-medium ${T.accentTxt}`}>{usedName}</span>
                    {!form.projectName.trim() && <span className="ml-1 opacity-40">(auto)</span>}
                  </span>
                )}
                <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                  <span className={`hidden sm:inline text-xs ${T.t3}`}>Cmd/Ctrl + Enter</span>
                  {startOnly && isEntryMode(mode) && (
                    <button
                      type="button"
                      onClick={() => openSample(applyEntrySample(mode))}
                      className={`min-h-[44px] px-4 rounded-lg text-sm font-medium ${T.btnGhost}`}
                    >
                      結果の見本を見る
                    </button>
                  )}
                  {results && !isEntry && (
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
                    className={`relative flex items-center gap-1.5 min-h-[44px] px-5 rounded-lg font-semibold text-sm text-white shadow-sm disabled:opacity-90 transition-all overflow-hidden ${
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
                          {isEntry
                            ? '今週やることを出す'
                            : mode === 'player'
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
            className={`hidden ${startOnly ? '' : 'lg:flex'} items-center justify-center shrink-0 cursor-col-resize group transition-colors self-stretch ${isDragging ? 'w-1.5 bg-brand/40' : 'w-4 hover:bg-brand/10'}`}
          >
            <GripVertical
              className={`w-3 h-3 transition-colors ${isDragging ? 'text-brand' : 'text-slate-300 dark:text-slate-600 group-hover:text-brand-light'}`}
            />
          </div>

          {/* ── RIGHT: Results pane ── */}
          <div
            ref={resultsRef}
            className={startOnly ? 'hidden' : 'w-full lg:pl-2 min-w-0 mt-4 lg:mt-0 scroll-mt-2'}
            style={{ flex: 1 }}
          >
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
              onDrillDown={
                isSeedData && isEntry
                  ? undefined
                  : (idea, block, index) =>
                      drillDownIdea(
                        idea,
                        index,
                        block,
                        apiKey,
                        provider,
                        effectiveEndpoint,
                        localModelId,
                      )
              }
              onDraft={
                isSeedData && isEntry
                  ? undefined
                  : (target, kind, label) =>
                      createDraft(
                        target,
                        kind,
                        label,
                        apiKey,
                        provider,
                        effectiveEndpoint,
                        localModelId,
                      )
              }
              draftingId={draftingId}
              onPatchIdea={isSeedData ? undefined : handlePatchIdea}
              messageLabel={messageLabel}
              isEntrySample={isSeedData && isEntry}
              onStartNew={isEntry ? handleStartNew : undefined}
              drillingDownId={drillingDownId}
              onDownload={
                report && results
                  ? (fmt) => {
                      const ts = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
                      if (fmt !== 'pptx') countStep('export');
                      switch (fmt) {
                        case 'md':
                          dlFile(report, `${usedName}_${ts}.md`, 'text/markdown');
                          break;
                        case 'txt':
                          dlFile(mdToTxt(report), `${usedName}_${ts}.txt`, 'text/plain');
                          break;
                        case 'csv':
                          dlFile(
                            buildReportCsv(usedName, effForm, results, modelLabel, dep),
                            `${usedName}_${ts}.csv`,
                            'text/csv',
                          );
                          break;
                        case 'pdfDl':
                          downloadPdf(report, `${usedName}_${ts}`);
                          break;
                        case 'pptx':
                          setShowDeck(true);
                          break;
                        case 'pdf':
                          printReport(report, usedName);
                          break;
                      }
                    }
                  : undefined
              }
            />
          </div>
        </div>
        <AppFooter />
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
              // 動画モーダルのアンマウント完了後にツアー開始。入口の画面には案内する項目がない
              if (!isEntry) requestAnimationFrame(() => setShowTour(true));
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
          onStartTour={isEntry ? undefined : () => requestAnimationFrame(() => setShowTour(true))}
          onStartVideo={() => setShowWelcomeVideo(true)}
          onStartResultsTour={
            results ? () => requestAnimationFrame(() => setShowResultsTour(true)) : undefined
          }
        />
      )}
      {showDeck && results && (
        <DeckModal initial={loadDesign()} onClose={() => setShowDeck(false)} onSave={saveDeck} />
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
                  if (fmt !== 'pptx') countStep('export');
                  switch (fmt) {
                    case 'csv':
                      dlFile(
                        buildReportCsv(usedName, effForm, results, modelLabel, dep),
                        `${usedName}_${ts}.csv`,
                        'text/csv',
                      );
                      break;
                    case 'pdfDl':
                      downloadPdf(report, `${usedName}_${ts}`);
                      break;
                    case 'pptx':
                      setShowPrev(false);
                      setShowDeck(true);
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
          onOpen={handleOpenLog}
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
