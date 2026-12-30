import { useState, useMemo, useCallback } from 'react';
import { BrainstormForm, BrainstormMode, AIResults, LogEntry, SessionType } from '../types';
import { nextSeed, getSeedByIndex, MOCK_SCENARIOS } from '../constants/mockData';
import { TYPES, getDeepDiveSuggestions, PURPOSE_CLUSTERS } from '../constants/prompts';
import { autoN } from '../utils/formatters';
import { isProMode } from '../constants/models';
import { findTask, isEntryMode } from '../constants/entryTasks';
import { entrySample } from '../constants/entrySamples';
import {
  issuesToText,
  readLog,
  selectIndustry,
  startingEntry,
  toEntryForm,
} from '../utils/consult';
import type { EntryMode, Industry } from '../types';

/** モード別のデフォルト sessionType */
const MODE_DEFAULT_SESSION: Record<BrainstormMode, SessionType> = {
  strategy: 'product',
  player: 'dev-org',
  designer: 'ux-research',
  sales: 'marketing',
  marketer: 'marketing',
};

const MODE_KEY = 'ai-brainstorm-mode';
const INDUSTRY_KEY = 'ai-brainstorm-industry';

/** 最初のモードと業種を決めて保存し、使ったURLの指定を消す */
const readStart = () => {
  try {
    const start = startingEntry(
      window.location.search,
      localStorage.getItem(MODE_KEY),
      localStorage.getItem(INDUSTRY_KEY),
    );
    const url = new URL(window.location.href);
    if (url.searchParams.has('entry') || url.searchParams.has('industry')) {
      localStorage.setItem(MODE_KEY, start.mode);
      localStorage.setItem(INDUSTRY_KEY, start.industry);
      url.searchParams.delete('entry');
      url.searchParams.delete('industry');
      window.history.replaceState(window.history.state, '', url);
    }
    return start;
  } catch {
    return startingEntry('', null, null);
  }
};

const initialFormState: BrainstormForm = {
  projectName: '',
  productService: '',
  teamGoals: '',
  sessionType: 'product',
  customSession: '',
  issues: [{ text: '', detail: '', sub: [] }],
  serviceUrl: '',
  competitors: [],
  kpis: [],
};

export const useBrainstormForm = () => {
  const [dep, setDep] = useState(2);
  const [start] = useState(readStart);
  const [form, setForm] = useState<BrainstormForm>({
    ...initialFormState,
    industry: start.industry,
  });
  const [usedName, setUsedName] = useState('');
  const [mode, setModeState] = useState<BrainstormMode>(start.mode);
  /** 初期値を補った入力。AI・書き出し・履歴にはこれを渡す */
  const effForm = useMemo(() => toEntryForm(mode, form), [mode, form]);

  const setMode = useCallback((next: BrainstormMode) => {
    setModeState(next);
    localStorage.setItem(MODE_KEY, next);
    // モード切替時: デフォルト sessionType にリセット、フォーム一部クリア
    setForm((prev) => ({
      ...prev,
      sessionType: MODE_DEFAULT_SESSION[next],
      taskId: undefined,
      teamGoals: '',
      issues: [{ text: '', detail: '', sub: [] }],
    }));
  }, []);

  const setIndustry = useCallback(
    (industry: Industry) => {
      localStorage.setItem(INDUSTRY_KEY, industry);
      setForm((prev) => selectIndustry(mode, prev, industry));
    },
    [mode],
  );

  /** モードに応じたセッション種別だけ返す（ドロップダウン用） */
  const modeSessionTypes = useMemo(() => {
    const modeTypes = new Set<string>(
      PURPOSE_CLUSTERS.filter((c) => c.mode === mode).map((c) => c.sessionType as string),
    );
    // other は常に含める
    modeTypes.add('other');
    return Object.fromEntries(Object.entries(TYPES).filter(([k]) => modeTypes.has(k))) as Record<
      string,
      string
    >;
  }, [mode]);

  const sesLabel = useMemo(
    () =>
      findTask(mode, form.taskId)?.label ??
      (form.sessionType === 'other' ? form.customSession || 'カスタム' : TYPES[form.sessionType]),
    [mode, form.taskId, form.sessionType, form.customSession],
  );

  const suggestions = useMemo(
    () =>
      getDeepDiveSuggestions(
        effForm.sessionType,
        effForm.productService,
        effForm.issues.map((x) => x.text).filter(Boolean),
        (effForm.kpis || []).filter((k) => k.label && k.value),
        (effForm.competitors || []).some((c) => c.name || c.url),
      ),
    [effForm],
  );

  const issueStr = useMemo(() => issuesToText(effForm.issues), [effForm.issues]);

  const getValidProjectName = useCallback(() => {
    return (
      form.projectName.trim() ||
      findTask(mode, form.taskId)?.label ||
      autoN(form.productService, form.teamGoals)
    );
  }, [mode, form]);

  const applySeed = useCallback((index?: number) => {
    const s = index !== undefined ? getSeedByIndex(index) : nextSeed();
    const isPro = isProMode(localStorage.getItem('userApiKey') || '');

    setDep(isPro ? s.dep : Math.min(s.dep, 3));
    setForm((prev) => ({ ...s.form, industry: prev.industry }));
    setUsedName(s.form.projectName || autoN(s.form.productService, s.form.teamGoals));

    return { modelId: s.modelId, results: s.results as AIResults, form: s.form };
  }, []);

  /** 入口の見本を開く */
  const applyEntrySample = useCallback(
    (entry: EntryMode) => {
      const s = entrySample(entry, form.industry);
      const next = { ...s.form, industry: form.industry, industryName: form.industryName };
      setForm(next);
      setUsedName(findTask(entry, next.taskId)?.label ?? '');
      return { form: toEntryForm(entry, next), results: s.results };
    },
    [form.industry, form.industryName],
  );

  /** 履歴の入力とモードに戻す。以前の履歴に無い項目は初期値で補う */
  const restoreLog = useCallback((log: LogEntry) => {
    const { mode: saved, form: savedForm } = readLog(log);
    setModeState(saved);
    localStorage.setItem(MODE_KEY, saved);
    setForm((prev) => ({
      ...initialFormState,
      ...savedForm,
      industry: savedForm.industry ?? prev.industry,
    }));
    setUsedName(log.projectName);
  }, []);

  /** 新しい相談を始める。対象のサービスと競合・KPIは引き継ぐ */
  const resetForm = useCallback(
    (keepContext: boolean) =>
      setForm((prev) => ({
        ...initialFormState,
        sessionType: MODE_DEFAULT_SESSION[mode],
        industry: prev.industry,
        industryName: prev.industryName,
        ...(keepContext
          ? { productService: prev.productService, competitors: prev.competitors, kpis: prev.kpis }
          : {}),
      })),
    [mode],
  );

  return {
    form,
    effForm,
    isEntry: isEntryMode(mode),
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
    seedScenarios: MOCK_SCENARIOS,
  };
};
