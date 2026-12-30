import type { Meta, StoryObj } from '@storybook/react-vite';
import { HeaderBar } from './HeaderBar';
import { fn } from 'storybook/test';

const seedScenarios = [
  { label: 'ITエンジニア採用', form: { productService: 'IT人材紹介', sessionType: 'ops' } },
  {
    label: 'ハイクラス転職',
    form: { productService: 'エグゼクティブ紹介', sessionType: 'growth' },
  },
];

const meta = {
  title: 'Layout/HeaderBar',
  component: HeaderBar,
  args: {
    seedScenarios,
    onSeed: fn(),
    onPreset: fn(),
    onToggleTheme: fn(),
    onShowHelp: fn(),
    onShowLogs: fn(),
    onToggleCfg: fn(),
    showCfg: false,
    expert: true,
    activePreset: 'equal',
  },
} satisfies Meta<typeof HeaderBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Free mode: 残り回数表示 */
export const FreeMode: Story = {
  args: {
    expert: true,
    proMode: false,
    modelLabel: '6 Luna',
    connStatus: { status: 'idle', msg: '' },
    isDark: false,
    lastUsedModel: null,
    freeRemaining: { remaining: 45, limit: 50 },
  },
};

/** Pro mode: Pro バッジ */
export const ProMode: Story = {
  args: {
    expert: true,
    proMode: true,
    modelLabel: '6 Luna',
    connStatus: { status: 'ok', msg: '接続成功' },
    isDark: false,
    lastUsedModel: 'gpt-6-luna',
    freeRemaining: null,
  },
};

/** 6 Luna 表示 */
export const WithNanoModel: Story = {
  args: {
    expert: true,
    proMode: true,
    modelLabel: '6 Luna',
    connStatus: { status: 'ok', msg: '接続成功' },
    isDark: true,
    lastUsedModel: 'gpt-6-luna',
    freeRemaining: null,
  },
};
