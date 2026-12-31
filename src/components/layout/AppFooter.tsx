import React from 'react';
import { countStep, type UsageStep } from '../../utils/usage';
import { T } from '../../constants/theme';

const LINKS: { href: string; label: string; step: UsageStep }[] = [
  {
    href: 'https://github.com/BoxPistols/brain-brain-brain',
    label: 'GitHub',
    step: 'link-github',
  },
  { href: 'https://github.com/BoxPistols', label: '作者', step: 'link-author' },
  {
    href: 'https://sumi-agent.vercel.app/',
    label: 'Sumi（経歴書の個人情報を隠すツール）',
    step: 'link-sister',
  },
];

export const AppFooter: React.FC = () => (
  <footer
    className={`mt-8 pb-4 sm:pr-16 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${T.t3}`}
  >
    <span>利用回数だけを計測しています。入力と結果は計測に含みません</span>
    {LINKS.map(({ href, label, step }) => (
      <a
        key={href}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => countStep(step)}
        className="inline-flex items-center min-h-[32px] underline underline-offset-2 hover:text-slate-900 dark:hover:text-white"
      >
        {label}
      </a>
    ))}
  </footer>
);
