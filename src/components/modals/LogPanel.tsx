import React, { useRef } from 'react';
import {
  ArrowRight,
  History,
  Download,
  Trash2,
  Upload,
  ToggleLeft,
  ToggleRight,
  X,
} from 'lucide-react';
import { LogEntry, Settings as AppSettings } from '../../types';
import { STATUS_LABEL, canOpen, trackedIdeas } from '../../utils/consult';
import { T } from '../../constants/theme';

interface LogPanelProps {
  logs: LogEntry[];
  onClose: () => void;
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
  onExportAll: () => void;
  onExportAnswers: () => void;
  onExportOne: (log: LogEntry) => void;
  onOpen: (log: LogEntry) => void;
  onImport: (data: unknown) => number;
  settings: AppSettings;
  onSettings: (s: AppSettings) => void;
}

export const LogPanel: React.FC<LogPanelProps> = ({
  logs,
  onClose,
  onDelete,
  onDeleteAll,
  onExportAll,
  onExportAnswers,
  onExportOne,
  onOpen,
  onImport,
  settings,
  onSettings,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      try {
        if (ev.target?.result) {
          const count = onImport(JSON.parse(ev.target.result as string));
          if (count > 0) {
            alert(`${count}件の相談を読み込みしました`);
          } else {
            alert('相談のデータが見つかりませんでした。ファイル形式を確認してください。');
          }
        }
      } catch {
        alert('JSONの読み込みに失敗しました。ファイル形式を確認してください。');
      }
    };
    r.readAsText(f);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-panel-title"
    >
      <div
        className={`${T.card} w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`flex items-center justify-between px-4 py-2.5 border-b ${T.div} shrink-0`}>
          <div className="flex items-center gap-2">
            <History className={`w-4 h-4 ${T.accentTxt}`} aria-hidden />
            <span id="log-panel-title" className={`text-sm font-semibold ${T.t1}`}>
              これまでの相談
            </span>
            <span className={`text-xs ${T.t3}`}>{logs.length}件</span>
          </div>
          <button onClick={onClose} className={`p-2 rounded-lg ${T.btnGhost}`} aria-label="閉じる">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Save mode */}
        <div className={`px-4 py-2 border-b ${T.div} flex items-center gap-2 flex-wrap text-xs`}>
          <span className={T.t3}>保存する内容:</span>
          {(['all', 'answers', 'off'] as const).map((m) => (
            <button
              key={m}
              onClick={() => onSettings({ ...settings, logMode: m })}
              className={`px-2 py-1 rounded-lg border transition text-xs ${
                settings.logMode === m
                  ? 'bg-brand-50 dark:bg-brand-light/20 border-brand-light dark:border-brand-light/50 text-brand-dark dark:text-white'
                  : `${T.btnGhost} border-slate-200 dark:border-slate-700/60`
              }`}
            >
              {{ all: '質問も結果も保存', answers: '結果だけ保存', off: '保存しない' }[m]}
            </button>
          ))}
          <button
            onClick={() => onSettings({ ...settings, autoSave: !settings.autoSave })}
            className={`flex items-center gap-1 ml-auto text-xs ${T.t2}`}
          >
            {settings.autoSave ? (
              <ToggleRight className="w-4 h-4 text-emerald-500" />
            ) : (
              <ToggleLeft className="w-4 h-4" />
            )}
            自動保存
          </button>
        </div>

        {/* Actions */}
        <div className={`px-4 py-2 border-b ${T.div} flex items-center gap-2 flex-wrap text-xs`}>
          <button
            onClick={onExportAll}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs ${T.btnGhost}`}
          >
            <Download className="w-3 h-3" />
            すべて書き出す
          </button>
          <button
            onClick={onExportAnswers}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs ${T.btnGhost}`}
          >
            <Download className="w-3 h-3" />
            結果だけ書き出す
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs ${T.btnGhost}`}
          >
            <Upload className="w-3 h-3" />
            読み込む
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            onChange={handleImport}
            className="hidden"
          />
          {logs.length > 0 && (
            <button
              onClick={onDeleteAll}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/30 transition ml-auto"
            >
              <Trash2 className="w-3 h-3" />
              全削除
            </button>
          )}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {logs.length === 0 && (
            <p className={`text-xs ${T.t3} text-center py-8`}>
              まだ相談がありません。結果が出ると、ここに残ります。このブラウザの中だけに保存します。
            </p>
          )}
          {logs.map((log) => (
            <div key={log.id} className={`${T.cardFlat} p-3`}>
              <div className="flex items-center justify-between mb-1">
                <span className={`text-sm font-semibold ${T.t1}`}>{log.projectName}</span>
                <span className={`text-xs ${T.t3}`}>
                  {new Date(log.timestamp).toLocaleString('ja-JP')}
                </span>
              </div>
              <p className={`text-xs ${T.t2} mb-2 line-clamp-2`}>
                {log.results?.understanding?.slice(0, 120)}…
              </p>
              {canOpen(log) && trackedIdeas(log.results!).length > 0 && (
                <ul className={`text-xs ${T.t2} mb-2 space-y-0.5`}>
                  {trackedIdeas(log.results!).map((i) => (
                    <li key={i.title}>
                      {STATUS_LABEL[i.progress!.status]}: {i.title}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex items-center gap-3">
                {canOpen(log) && (
                  <button
                    onClick={() => onOpen(log)}
                    className={`flex items-center gap-1 min-h-[36px] px-3 rounded-lg text-xs font-medium ${T.btnGhost}`}
                  >
                    開く
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                  </button>
                )}
                <button
                  onClick={() => onExportOne(log)}
                  className={`text-xs ${T.accentTxt} flex items-center gap-0.5`}
                >
                  <Download className="w-3 h-3" />
                  JSON
                </button>
                <button
                  onClick={() => onDelete(log.id)}
                  className="text-xs text-red-700 dark:text-red-300 flex items-center gap-0.5 ml-auto"
                >
                  <Trash2 className="w-3 h-3" />
                  削除
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
