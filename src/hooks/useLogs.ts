import { useState, useCallback, useEffect, useRef } from 'react';
import { LogEntry, Settings, BrainstormForm, AIResults } from '../types';
import { loadLogs, saveLogs, loadSettings, saveSettings } from '../utils/storage';
import { MAX_LOGS, SAVE_DEBOUNCE_MS } from '../constants/config';

export const useLogs = () => {
  const [logs, setLogs] = useState<LogEntry[]>(() => loadLogs());
  const [stgSettings, setStgSettings] = useState<Settings>(() => loadSettings());
  const [showLogs, setShowLogs] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logsRef = useRef(logs);

  const flush = useCallback(() => {
    if (!saveTimer.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (!saveLogs(logsRef.current)) {
      console.warn('localStorage quota exceeded — logs may not be saved');
    }
  }, []);

  const debouncedSave = useCallback(
    (data: LogEntry[]) => {
      logsRef.current = data;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(flush, SAVE_DEBOUNCE_MS);
    },
    [flush],
  );

  // 入力した直後に閉じても、待っている保存を済ませる
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [flush]);

  const updateSettings = useCallback((s: Settings) => {
    setStgSettings(s);
    saveSettings(s);
  }, []);

  const saveLog = useCallback(
    (
      pn: string,
      f: BrainstormForm,
      res: AIResults,
      q: string,
      modelName: string,
      depth: number,
      mode?: string,
    ): string | null => {
      if (stgSettings.logMode === 'off') return null;

      const entry: LogEntry = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        projectName: pn,
        model: modelName,
        depth,
        ...(mode ? { mode: mode as LogEntry['mode'] } : {}),
        form: f,
        ...(stgSettings.logMode === 'all' ? { query: q, results: res } : { results: res }),
      };

      const updated = [entry, ...logsRef.current].slice(0, MAX_LOGS);
      setLogs(updated);
      debouncedSave(updated);
      return entry.id;
    },
    [stgSettings, debouncedSave],
  );

  /** 開いている相談の結果（深掘り、見直し、進み具合）を同じ履歴に上書きする */
  const updateLog = useCallback(
    (id: string, results: AIResults) => {
      const current = logsRef.current.find((l) => l.id === id);
      if (!current || current.results === results) return;
      const updated = logsRef.current.map((l) => (l.id === id ? { ...l, results } : l));
      setLogs(updated);
      debouncedSave(updated);
    },
    [debouncedSave],
  );

  const deleteLog = useCallback(
    (id: string) => {
      const u = logsRef.current.filter((l) => l.id !== id);
      setLogs(u);
      debouncedSave(u);
    },
    [debouncedSave],
  );

  const deleteAllLogs = useCallback(() => {
    if (!window.confirm('これまでの相談をすべて削除しますか？')) return;
    logsRef.current = [];
    setLogs([]);
    saveLogs([]);
  }, []);

  const importLogs = useCallback((data: unknown): number => {
    const arr = Array.isArray(data) ? data : [data];
    const valid = arr.filter(
      (d): d is LogEntry => d != null && typeof d === 'object' && 'id' in d && 'timestamp' in d,
    );
    if (valid.length === 0) return 0;
    const merged = [...valid, ...logsRef.current];
    const unique = [...new Map(merged.map((x) => [x.id, x])).values()]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, MAX_LOGS);

    logsRef.current = unique;
    setLogs(unique);
    if (!saveLogs(unique)) {
      alert('ストレージ容量が不足しています。古いログを削除してください。');
    }
    return valid.length;
  }, []);

  return {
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
  };
};
