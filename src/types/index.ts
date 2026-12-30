/** 課題を選んで始める入口 */
export type EntryMode = 'sales' | 'marketer';
export type Industry = 'none' | 'hr' | 'it' | 'other';
/** 「その他の用途」の中のモード */
export type ExpertMode = 'strategy' | 'player' | 'designer';
export type BrainstormMode = EntryMode | ExpertMode;

export type SessionType =
  | 'product'
  | 'marketing'
  | 'growth'
  | 'innovation'
  | 'cx'
  | 'ops'
  | 'dx'
  | 'design-system'
  | 'dev-org'
  | 'design-org'
  | 'task-flow'
  | 'personal-mission'
  | 'arch-design'
  | 'test-quality'
  | 'devops-delivery'
  | 'frontend-eng'
  | 'ux-research'
  | 'accessibility'
  | 'interaction-design'
  | 'design-handoff'
  | 'other';
export type Priority = 'High' | 'Medium' | 'Low';
export type Effort = 'High' | 'Medium' | 'Low';
export type Impact = 'High' | 'Medium' | 'Low';

export interface Issue {
  text: string;
  detail: string;
  sub: string[];
}

export type IssueTemplate = Issue;

export interface CompetitorEntry {
  name: string;
  url: string;
  note: string;
}

export interface KpiEntry {
  label: string;
  value: string;
}

export interface BrainstormForm {
  projectName: string;
  productService: string;
  teamGoals: string;
  sessionType: SessionType;
  customSession: string;
  issues: Issue[];
  serviceUrl: string;
  competitors: CompetitorEntry[];
  kpis: KpiEntry[];
  /** 入口が sales / marketer のときに選んだ業種 */
  industry?: Industry;
  /** 業種が other のときに書いた名前 */
  industryName?: string;
  /** 入口が sales / marketer のときに選んだ課題 */
  taskId?: string;
  /** 入口が sales / marketer のときに書いた今の状況 */
  situation?: string;
}

export interface FeasibilityScore {
  total: number; // 0-100 総合スコア
  resource: number; // 0-100 リソース充足度
  techDifficulty: number; // 0-100 技術的実現容易性（高い = 容易）
  orgAcceptance: number; // 0-100 組織受容性
}

export type ProgressStatus = 'todo' | 'doing' | 'done';

export interface IdeaProgress {
  status: ProgressStatus;
  note: string;
}

/** 案から作る文。message: 相手に送る文 / share: 社内共有 / metrics: 確認する数字 */
export type DraftKind = 'message' | 'share' | 'metrics';

export interface FirstStep {
  ideaIndex: number;
  reason: string;
  action: string;
}

export interface Idea {
  title: string;
  description: string;
  priority: Priority;
  effort: Effort;
  impact: Impact;
  feasibility?: FeasibilityScore;
  subIdeas?: Idea[];
  progress?: IdeaProgress;
  drafts?: Partial<Record<DraftKind, string>>;
}

export interface DeepDiveEntry {
  question: string;
  answer: string;
}

export interface RefinementEntry {
  review: string;
  answer: string;
  results?: AIResults; // ブラッシュアップ後の構造的結果
}

export interface AIResults {
  understanding: string;
  ideas: Idea[];
  suggestions?: string[];
  keyIssue?: string;
  funnelStage?: string;
  firstStep?: FirstStep;
  deepDive?: string;
  deepDives?: DeepDiveEntry[];
  refinement?: string;
  refinements?: RefinementEntry[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  projectName: string;
  model: string;
  depth: number;
  mode?: BrainstormMode;
  form: BrainstormForm;
  query?: string;
  results?: AIResults;
}

export interface Settings {
  logMode: 'all' | 'answers' | 'off';
  autoSave: boolean;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ConnStatus {
  status: 'idle' | 'testing' | 'ok' | 'error';
  msg: string;
}

export interface ModelInfo {
  id: string;
  label: string;
  t: string;
  cost: string;
}

export type LLMProvider = 'openai' | 'ollama' | 'lmstudio';

export interface MockScenario {
  label: string;
  prov: string;
  modelId: string;
  dep: number;
  form: BrainstormForm;
  results: AIResults;
}
