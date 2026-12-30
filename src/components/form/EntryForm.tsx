import React from 'react';
import {
  Mail,
  MessagesSquare,
  UserCheck,
  Building2,
  UserPlus,
  Search,
  MousePointerClick,
  FileText,
  ChevronRight,
  SlidersHorizontal,
  CalendarPlus,
  FileCheck2,
  RotateCw,
  Repeat,
} from 'lucide-react';
import type { BrainstormForm, EntryMode, Industry } from '../../types';
import { defaultService, findTask, INDUSTRY_LABELS, tasksFor } from '../../constants/entryTasks';
import { FREE_DEPTH, PRO_DEPTH } from '../../constants/prompts';
import { selectTask } from '../../utils/consult';
import { T } from '../../constants/theme';
import { CompetitiveIntelSection } from './CompetitiveIntelSection';

const ICONS: Record<string, typeof Mail> = {
  'new-meetings': CalendarPlus,
  'proposal-win': FileCheck2,
  'stalled-deals': RotateCw,
  'repeat-referral': Repeat,
  'page-response': MousePointerClick,
  'scout-reply': Mail,
  'interview-apply': MessagesSquare,
  'offer-decline': UserCheck,
  'client-repeat': Building2,
  'more-leads': UserPlus,
  'search-visits': Search,
  'job-page-apply': MousePointerClick,
  'content-leads': FileText,
};

interface Props {
  mode: EntryMode;
  form: BrainstormForm;
  setForm: React.Dispatch<React.SetStateAction<BrainstormForm>>;
  onIndustryChange: (industry: Industry) => void;
  dep: number;
  setDep: (d: number) => void;
  proMode: boolean;
  showValidation: boolean;
  /** 結果の横に置くときは1列にする */
  narrow: boolean;
}

export const EntryForm: React.FC<Props> = ({
  mode,
  form,
  setForm,
  onIndustryChange,
  dep,
  setDep,
  proMode,
  showValidation,
  narrow,
}) => {
  const task = findTask(mode, form.taskId);
  const depths = proMode ? PRO_DEPTH : FREE_DEPTH;
  const noTask = showValidation && !task;
  const noSituation = showValidation && !form.situation?.trim();
  const set = (patch: Partial<BrainstormForm>) => setForm((p) => ({ ...p, ...patch }));

  return (
    <>
      <fieldset className="mb-4">
        <legend className={`text-sm font-semibold ${T.t1} mb-2`}>
          業種
          <span className={`ml-2 text-xs font-normal ${T.t3}`}>任意。選ぶと答えに反映します</span>
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(INDUSTRY_LABELS) as Industry[]).map((key) => {
            const active = key === (form.industry ?? 'none');
            return (
              <label
                key={key}
                className={`flex items-center min-h-[40px] px-2.5 sm:px-3 rounded-lg border cursor-pointer text-sm transition-colors focus-within:ring-2 focus-within:ring-brand-light ${
                  active
                    ? 'border-brand dark:border-brand-light bg-brand-50 dark:bg-brand-light/15 text-brand-dark dark:text-white font-medium'
                    : `border-slate-200 dark:border-slate-700 ${T.t2} hover:border-slate-400 dark:hover:border-slate-500`
                }`}
              >
                <input
                  type="radio"
                  name="industry"
                  value={key}
                  checked={active}
                  onChange={() => onIndustryChange(key)}
                  className="sr-only"
                />
                {INDUSTRY_LABELS[key]}
              </label>
            );
          })}
        </div>
        {form.industry === 'other' && (
          <input
            value={form.industryName ?? ''}
            onChange={(e) => set({ industryName: e.target.value })}
            aria-label="業種の名前"
            placeholder="例: 建設、不動産、教育"
            maxLength={30}
            className={`${T.inp} mt-2 !text-base md:!text-sm`}
          />
        )}
      </fieldset>

      <fieldset className="mb-5" aria-describedby={noTask ? 'task-error' : undefined}>
        <legend className={`text-sm font-semibold ${T.t1} mb-2`}>解決したい課題</legend>
        <div className={`grid gap-2 ${narrow ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
          {tasksFor(mode, form.industry).map((t) => {
            const Icon = ICONS[t.id];
            const active = t.id === form.taskId;
            return (
              <label
                key={t.id}
                className={`flex items-center gap-3 min-h-[52px] px-3.5 py-2 rounded-lg border cursor-pointer text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-brand-light ${
                  active
                    ? 'border-brand dark:border-brand-light bg-brand-50 dark:bg-brand-light/15 text-brand-dark dark:text-white'
                    : `border-slate-200 dark:border-slate-700 ${T.t1} hover:border-slate-400 dark:hover:border-slate-500`
                }`}
              >
                <input
                  type="radio"
                  name="taskId"
                  value={t.id}
                  checked={active}
                  onChange={() => setForm((p) => selectTask(p, t.id))}
                  className="sr-only"
                />
                <Icon className={`w-5 h-5 shrink-0 ${active ? T.accentTxt : T.t3}`} aria-hidden />
                {t.label}
              </label>
            );
          })}
        </div>
        {noTask && (
          <p id="task-error" role="alert" className="mt-1.5 text-xs text-red-700 dark:text-red-300">
            課題を1つ選んでください
          </p>
        )}
      </fieldset>

      <div className="mb-4">
        <label htmlFor="situation" className={`block text-sm font-semibold ${T.t1} mb-2`}>
          今の状況
        </label>
        <textarea
          id="situation"
          value={form.situation ?? ''}
          onChange={(e) => set({ situation: e.target.value })}
          rows={3}
          placeholder={task?.placeholder ?? '例: うまくいっていないこと、これまでに試したこと'}
          aria-invalid={noSituation}
          aria-describedby="situation-note"
          className={`${T.inp} !text-base md:!text-sm leading-relaxed resize-y ${noSituation ? 'ring-2 ring-red-400 dark:ring-red-500' : ''}`}
        />
        <p id="situation-note" className={`mt-1.5 text-xs ${T.t3}`}>
          {noSituation ? (
            <span role="alert" className="text-red-700 dark:text-red-300">
              今の状況を一言書いてください
            </span>
          ) : (
            '書いた内容はAIに送ります。お客様や候補者の氏名、連絡先は書かないでください。'
          )}
        </p>
      </div>

      <details className="group mb-1 rounded-lg border border-slate-200 dark:border-slate-700">
        <summary
          className={`flex items-center gap-2 min-h-[44px] px-3 text-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden ${T.t2}`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden />
          詳しく設定
          <span className={`text-xs ${T.t3} truncate`}>
            対象: {form.productService.trim() || defaultService(mode, form)}
          </span>
          <ChevronRight
            className="w-4 h-4 ml-auto shrink-0 transition-transform group-open:rotate-90"
            aria-hidden
          />
        </summary>
        <div className="px-3 pb-3 space-y-3">
          <div className={`grid gap-3 ${narrow ? '' : 'md:grid-cols-2'}`}>
            <div>
              <label htmlFor="entryService" className={`block text-xs font-medium ${T.t2} mb-1`}>
                対象のサービス
              </label>
              <input
                id="entryService"
                value={form.productService}
                onChange={(e) => set({ productService: e.target.value })}
                placeholder={defaultService(mode, form)}
                className={T.inp}
              />
            </div>
            <div>
              <label htmlFor="entryGoal" className={`block text-xs font-medium ${T.t2} mb-1`}>
                目標
              </label>
              <input
                id="entryGoal"
                value={form.teamGoals}
                onChange={(e) => set({ teamGoals: e.target.value })}
                placeholder={task?.goal ?? '課題を選ぶと自動で入ります'}
                className={T.inp}
              />
            </div>
          </div>
          <div>
            <label htmlFor="entryDepth" className={`block text-xs font-medium ${T.t2} mb-1`}>
              分析の深さ
            </label>
            <select
              id="entryDepth"
              value={dep}
              onChange={(e) => setDep(Number(e.target.value))}
              className={T.inp}
            >
              {Object.entries(depths).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}（{v.wait}）
                </option>
              ))}
            </select>
          </div>
          <CompetitiveIntelSection form={form} setForm={setForm} />
        </div>
      </details>
    </>
  );
};
