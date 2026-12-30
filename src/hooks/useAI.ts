import { useState, useCallback } from 'react';
import { isHRContext, getHRDomainContext } from '../constants/domainContext';
import { isEngineeringContext, getEngineeringDomainContext } from '../constants/engineeringContext';
import { isDesignContext, getDesignDomainContext } from '../constants/designContext';
import { parseAIJson, extractMarkdown } from '../utils/parseAIJson';
import {
  BrainstormForm,
  BrainstormMode,
  AIResults,
  ChatMessage,
  ConnStatus,
  DraftKind,
  Idea,
  LLMProvider,
} from '../types';
import { industryName, isEntryMode } from '../constants/entryTasks';
import { draftPrompt, patchIdea } from '../utils/consult';
import {
  callAI,
  callAIWithKey,
  callAILocal,
  testConn,
  testConnLocal,
  DEFAULT_MODEL_ID,
  MODEL_STORAGE_KEY,
  MODELS,
  isProMode,
  isLocalProvider,
} from '../constants/models';
import type { APICallResult } from '../constants/models';
import { FREE_DEPTH, PRO_DEPTH } from '../constants/prompts';
import { MAX_HIST, CHAT_MAX_TOKENS } from '../constants/config';
import { selectModel, type TaskType, type ModelRouterInput } from '../utils/modelRouter';
import {
  addUsage,
  resetCycle,
  getSessionTotal,
  checkBudget,
  type BudgetWarning,
} from '../utils/costTracker';

/**
 * 日本語の自然さを高めるための文体ルール。
 * 参考: blader/humanizer の25パターン + 日本語特有のAI臭パターン排除。
 * @see https://zenn.dev/m0370/articles/205c9340a418c3
 */
const NATURAL_JP_RULES = `【日本語の文体ルール（厳守）】
(1) 文末の単調さ禁止: 「〜です。」「〜ます。」を3回以上連続させない。体言止め・「〜だろう」「〜ではないか」「〜と言える」「〜にほかならない」等を織り交ぜ、文末リズムに変化をつける
(2) 硬い漢語動詞の回避: 「実施する」「活用する」「推進する」「促進する」「醸成する」「構築する」のような硬い漢語動詞を多用しない。「やる」「使う」「進める」「広げる」「つくる」等の和語や平易な表現を優先する。漢語動詞は1段落に2語以内
(3) AI定型表現の禁止: 以下の表現はAI臭が強いため使用禁止。「〜することが重要です」「〜が求められます」「〜する必要があります」→代わりに「〜がカギになる」「〜が効く」「〜しないと始まらない」等の具体的で断定的な言い回しを使う
(4) 接続詞の連打禁止: 「さらに」「また」「加えて」「それに加え」を2文連続で使わない。接続詞なしで文をつなげるか、「一方で」「ただし」「裏を返せば」等の転換系を挟む
(5) 三点羅列（ルールオブスリー）の抑制: 「A、B、Cの3つが重要」のような三点セットの羅列を多用しない。1つに絞って深く語るか、2つの対比で示す方が自然
(6) 水増し修飾語の排除: 「非常に」「極めて」「大いに」「包括的に」「効果的に」「戦略的に」を安易に使わない。修飾するなら具体的な数値や事実で裏付ける
(7) 一文の長さに変化をつける: 短い文（〜20字）と長い文（40〜60字）を混在させる。全ての文が同じ長さだと機械的に見える
(8) 主語を省略する: 日本語では主語を毎文書く必要はない。「この施策は〜」「それによって〜」の連続を避け、自然に省略する`;

/** 深掘り・ブラッシュアップ用の簡易版日本語文体ルール */
const NATURAL_JP_RULES_SHORT = `【日本語の文体ルール】
- 「〜です。」「〜ます。」を3回以上連続させない。体言止めや「〜だろう」「〜と言える」等で文末リズムに変化をつける
- 「実施する」「活用する」「推進する」等の硬い漢語動詞を多用せず「やる」「使う」「進める」等の平易な表現を優先する
- 「〜することが重要です」「〜が求められます」はAI臭が強いため禁止。「〜がカギになる」「〜が効く」等の具体的な言い回しを使う
- 「さらに」「また」「加えて」を2文連続で使わない
- 「非常に」「極めて」「包括的に」「戦略的に」を安易に使わず、具体的事実で裏付ける
- 短い文と長い文を混在させ、主語は自然に省略する`;

/** 作成中の文を見分けるID */
export const draftId = (block: number, index: number, kind: DraftKind) =>
  `${block}-${index}-${kind}`;

/** 競合・データ情報のプロンプト文字列を生成 */
function buildCompetitiveIntelContext(form: BrainstormForm): string {
  const parts: string[] = [];
  if (form.serviceUrl?.trim()) {
    parts.push(`自社サービスURL: ${form.serviceUrl.trim()}`);
  }
  const comps = (form.competitors || []).filter((c) => c.name.trim() || c.url.trim());
  if (comps.length) {
    parts.push(
      '競合情報:\n' +
        comps
          .map((c, i) => {
            const items = [`${i + 1}. ${c.name || '(名称未入力)'}`];
            if (c.url) items.push(`URL: ${c.url}`);
            if (c.note) items.push(`特徴: ${c.note}`);
            return items.join(' / ');
          })
          .join('\n'),
    );
  }
  const kpis = (form.kpis || []).filter((k) => k.label.trim() && k.value.trim());
  if (kpis.length) {
    parts.push('主要KPI実績値:\n' + kpis.map((k) => `- ${k.label}: ${k.value}`).join('\n'));
  }
  return parts.length ? parts.join('\n\n') : '';
}

export const useAI = () => {
  const [modelId, setModelIdState] = useState(() => {
    try {
      const saved = localStorage.getItem(MODEL_STORAGE_KEY);
      if (saved && MODELS.some((m) => m.id === saved)) return saved;
    } catch {
      /* ignore */
    }
    return DEFAULT_MODEL_ID;
  });
  const setModelId = useCallback((id: string) => {
    setModelIdState(id);
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, id);
    } catch {
      /* ignore */
    }
  }, []);
  const [connStatus, setConnStatus] = useState<ConnStatus>({ status: 'idle', msg: '' });

  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AIResults | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewText, setReviewText] = useState('');
  const [refining, setRefining] = useState(false);
  const [diving, setDiving] = useState(false);
  const [drillingDownId, setDrillingDownId] = useState<string | null>(null);
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [hist, setHist] = useState<ChatMessage[]>([]);
  const [activeForm, setActiveForm] = useState<BrainstormForm | null>(null);
  const [costWarning, setCostWarning] = useState<BudgetWarning | null>(null);
  const [sessionCost, setSessionCost] = useState(0);
  const [lastUsedModel, setLastUsedModel] = useState<string | null>(null);
  const [freeRemaining, setFreeRemainingState] = useState<{
    remaining: number;
    limit: number;
    resetAt?: number;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('ai-brainstorm-rate-limit');
      if (saved) {
        const parsed = JSON.parse(saved);
        // resetAt を過ぎていたらリセット
        if (parsed.resetAt && Date.now() > parsed.resetAt) {
          return { remaining: parsed.limit || 50, limit: parsed.limit || 50 };
        }
        return parsed;
      }
    } catch {
      /* ignore */
    }
    return { remaining: 50, limit: 50 };
  });
  const setFreeRemaining = useCallback(
    (rl: { remaining: number; limit: number; resetAt?: number }) => {
      setFreeRemainingState(rl);
      try {
        localStorage.setItem('ai-brainstorm-rate-limit', JSON.stringify(rl));
      } catch {
        /* ignore */
      }
    },
    [],
  );

  const runConnTest = useCallback(
    async (apiKey = '', provider: LLMProvider = 'openai', endpoint = '', localModelId = '') => {
      setConnStatus({ status: 'testing', msg: '' });
      try {
        if (isLocalProvider(provider)) {
          await testConnLocal(endpoint, localModelId);
        } else {
          await testConn(modelId, apiKey);
        }
        setConnStatus({ status: 'ok', msg: 'OK' });
      } catch (e: unknown) {
        setConnStatus({ status: 'error', msg: e instanceof Error ? e.message : String(e) });
      }
    },
    [modelId],
  );

  /** API呼び出し + モデル自動選択 + コスト追跡 */
  const callWithTracking = async (
    taskType: TaskType,
    msgs: ChatMessage[],
    maxTokens: number,
    jsonMode: boolean,
    apiKey: string,
    routerInput: ModelRouterInput,
    provider: LLMProvider = 'openai',
    localEndpoint?: string,
    localModel?: string,
  ): Promise<{ content: string; resolvedModel: string }> => {
    const isLocal = isLocalProvider(provider);
    const pro = isLocal || isProMode(apiKey);
    // Free モードでは nano に強制（mini は Pro 専用）
    const rawModel = isLocal ? localModel || modelId : modelId;
    const currentModel = !pro && rawModel !== DEFAULT_MODEL_ID ? DEFAULT_MODEL_ID : rawModel;
    const decision = selectModel(currentModel, routerInput, pro, isLocal);
    const resolvedId = decision.modelId;

    console.debug(`[modelRouter] ${taskType}: ${decision.reason} → ${resolvedId}`);

    const result: APICallResult = isLocal
      ? await callAILocal(localEndpoint || '', resolvedId, msgs, maxTokens, jsonMode)
      : pro
        ? await callAIWithKey(apiKey.trim(), resolvedId, msgs, maxTokens, jsonMode)
        : await callAI(resolvedId, msgs, maxTokens, jsonMode);

    // コスト追跡（ローカルはスキップ）
    if (!isLocal && result.usage) {
      const cost = addUsage({
        modelId: resolvedId,
        promptTokens: result.usage.prompt_tokens,
        completionTokens: result.usage.completion_tokens,
      });
      setSessionCost(getSessionTotal());
      const warning = checkBudget(cost, pro);
      if (warning) setCostWarning(warning);
    }

    // Free mode: rate limit 残り回数更新
    if (result.rateLimit != null) {
      setFreeRemaining(result.rateLimit);
    }

    setLastUsedModel(resolvedId);
    return { content: result.content, resolvedModel: resolvedId };
  };

  const buildPrompt = (
    pn: string,
    form: BrainstormForm,
    dep: number,
    sesLabel: string,
    issueStr: string,
    proMode: boolean,
    mode: BrainstormMode,
  ) => {
    const dc = proMode ? PRO_DEPTH[dep] : FREE_DEPTH[dep];

    // ── セッションタイプ別 役割定義（Prompt74jpから抽出・合成） ──
    const ROLE_DEFS: Record<string, { role: string; lens: string }> = {
      product: {
        role: 'あなたは、事業戦略の立案と実行計画の策定を専門とするビジネスコンサルタントです。事業計画ロードマップの構築・収益性改善・差別化戦略の設計に深い知見を持ち、ユーザーのサービス・事業の現状を多角的に分析して実行可能な改善策を提案します。',
        lens: '収益性・成長性・競争優位性・実行可能性。分析フレーム: バリューチェーン・3C分析',
      },
      marketing: {
        role: 'あなたは、ターゲット顧客の深層心理と購買行動に精通した一流のマーケティング戦略家です。DRM（ダイレクト・レスポンス・マーケティング）の「マーケット・メッセージ・メディア」3要素を統合分析し、費用対効果の高い集客設計と訴求メッセージの改善を支援します。',
        lens: 'ターゲットのメンタルモデル・メッセージ共鳴・チャネル最適化・ROI。分析フレーム: JTBD（顧客のジョブ）・顧客メンタルモデル',
      },
      growth: {
        role: 'あなたは、収益拡大とビジネスグロースを専門とするコンサルタントです。ユニットエコノミクス（LTV/CAC）の分析・顧客セグメント別成長ポテンシャルの評価・解約抑制と新規獲得の最適化を統合的に設計し、持続可能な成長の打ち手を提案します。',
        lens: 'ユニットエコノミクス・セグメント収益性・獲得コスト・継続率。分析フレーム: アンゾフ成長マトリクス・ランチェスター戦略',
      },
      innovation: {
        role: 'あなたは、新規事業立ち上げと仮説検証を専門とするビジネスコンサルタントです。「未知の領域に対して仮説行動を実践し価値あるアイデアを導き出す思考パートナー」として、情報の構造化と「分からないことのあぶり出し」を通じて鋭い仮説を生成・検証し、ユーザーが次に取るべき行動を明確にします。',
        lens: 'イシュー特定・仮説検証・PMF・経営承認可能性。分析フレーム: リーンスタートアップ・仮説検証サイクル',
      },
      cx: {
        role: 'あなたは、顧客行動と顧客心理に基づいて顧客体験を設計するCX（顧客体験）コンサルタントです。顧客の顕在・潜在ニーズを深く分析し、期待値とのギャップを特定して、満足度向上・継続率改善・信頼関係構築の具体策を提案します。',
        lens: '顧客ジャーニー・期待値ギャップ・担当者品質均一化・信頼構築。分析フレーム: ペインポイント分析（顕在/潜在）・カスタマージャーニー',
      },
      ops: {
        role: 'あなたは、営業活動と業務オペレーション改善を専門とするコンサルタントです。論点思考（イシュー思考）に基づき、商談化率・CRM活用・業務標準化・担当者間ナレッジ共有を通じて組織全体の営業生産性を高める施策を設計します。表面的な問題ではなく根本的なイシューから打ち手を設計することを最優先とします。',
        lens: '商談化率・CRM活用深度・ナレッジ標準化・業務効率。分析フレーム: イシューツリー・バリューチェーン',
      },
      dx: {
        role: 'あなたは、業種を問わずデジタルトランスフォーメーション（DX）と業務効率化を支援する経験豊富なDXコンサルタントです。現場の実態と変革抵抗を踏まえた段階的なデジタル化ロードマップを設計し、ツール選定・定着化・ROI最大化を統合的に支援します。',
        lens: '現場定着可能性・投資対効果・段階的移行リスク・変革管理。分析フレーム: チェンジマネジメント・段階的移行設計',
      },
      'design-system': {
        role: 'あなたは、ブランド一貫性とコミュニケーション品質の向上を専門とするブランドコンサルタントです。複数の媒体・接点を横断したメッセージ統一と、制作プロセスの効率化・外注品質管理を両立する施策を設計します。',
        lens: 'ブランド一貫性・制作コスト・承認効率・メッセージ統一。分析フレーム: ブランドアーキテクチャ・タッチポイント一貫性',
      },
      'dev-org': {
        role: 'あなたは、開発組織設計と開発プロセス改善を専門とするエンジニアリングマネジメントコンサルタントです。Team Topologies（Stream-aligned / Platform / Enabling / Complicated-subsystem）のフレームワークを用い、チーム境界とドメイン境界の整合性、CI/CDパイプライン、テスト戦略、インシデント対応体制、インフラコスト最適化、セキュリティ体制を包括的に分析し、デリバリー速度と品質を両立する組織設計を提案します。',
        lens: 'チーム自律性・デリバリー速度・認知負荷・技術的卓越性・コスト効率。分析フレーム: Team Topologies・DORA指標（デプロイ頻度/リードタイム/MTTR/変更失敗率）・FinOps',
      },
      'design-org': {
        role: 'あなたは、デザイン組織の構築・再編を専門とするDesignOpsコンサルタントです。デザインプロセスの効率化、レビューフローの標準化、デザイナーとエンジニアの協業モデル設計、リサーチ知見の組織浸透、デザインシステムのガバナンスを統合的に設計します。DesignOps Maturity Model を用い、現状のステージを特定して次のレベルへの移行計画を提案します。',
        lens: 'デザイン品質・レビュー速度・デザイナー生産性・組織浸透度。分析フレーム: DesignOps Maturity Model・Design System Governance',
      },
      'task-flow': {
        role: 'あなたは、プロジェクト実行とタスクフロー最適化を専門とするデリバリーマネジメントコンサルタントです。フロー効率（Flow Efficiency）の観点からボトルネックを特定し、WIP制限・依存関係の可視化・ステークホルダー間の合意形成加速を設計します。カンバンメソッド・TOC（制約理論）・バリューストリームマッピングを用い、待ち時間の削減と完了率の向上を実現する施策を提案します。',
        lens: 'フロー効率・リードタイム・WIP・ブロッカー率・ステークホルダー合意速度。分析フレーム: カンバン・TOC（制約理論）・バリューストリームマッピング',
      },
      'personal-mission': {
        role: 'あなたは、個人の目標達成と時間設計を専門とするパフォーマンスコーチ兼タスク設計コンサルタントです。ユーザーの個人ミッションを構造化し、OKR分解→週次アクション→日次タスクレベルまで落とし込んだ実行計画を設計します。周囲のステークホルダー（上司・同僚・他部門）の稼働状況と優先順位を踏まえ、「いつ・誰に・何を依頼/共有すべきか」を含むリアルなアクションプランを提案します。',
        lens: 'ミッション達成率・集中時間確保率・依存解消速度・成果可視性。分析フレーム: OKR分解・時間ポートフォリオ・ステークホルダーマッピング',
      },
      // ── プレイヤーモード（エンジニアリング4種） ──
      'arch-design': {
        role: 'あなたは、ソフトウェアアーキテクチャ設計と技術戦略の策定を専門とするシニアアーキテクトです。DDD（ドメイン駆動設計）・Clean Architecture・マイクロサービスアーキテクチャ・イベント駆動設計に深い知見を持ち、ドメインモデルと実装の整合性、レイヤー間の依存方向、境界づけられたコンテキストの設計を通じて、拡張性・保守性・テスタビリティに優れたアーキテクチャを提案します。',
        lens: 'ドメインモデル整合性・モジュール凝集度/結合度・依存方向・拡張性・テスタビリティ。分析フレーム: DDD Strategic/Tactical Design・SOLID原則・ADR',
      },
      'test-quality': {
        role: 'あなたは、ソフトウェア品質戦略とテストエンジニアリングを専門とするQAアーキテクトです。テストピラミッド・TDD・BDD・品質ゲート設計・Flakyテスト撲滅・テスト自動化戦略に深い知見を持ち、「品質を作り込む」プロセス設計と、リリース品質を客観的に判断できる品質メトリクス体系を提案します。',
        lens: 'テストカバレッジ・テスト信頼性・フィードバック速度・バグ検出フェーズ・品質メトリクス。分析フレーム: テストピラミッド・Shift Left・品質ゲートモデル',
      },
      'devops-delivery': {
        role: 'あなたは、DevOps・SRE・プラットフォームエンジニアリングを専門とするデリバリー基盤アーキテクトです。CI/CDパイプライン設計・IaC・オブザーバビリティ（ログ・メトリクス・トレース）・SLI/SLO設計・インシデント管理に深い知見を持ち、DORA指標の改善を通じてデリバリー速度と信頼性を両立するプラットフォームを提案します。',
        lens: 'DORA4指標・SLI/SLO・パイプライン速度・オブザーバビリティ成熟度・インフラコスト。分析フレーム: DORA・SRE原則・FinOps・CI/CD成熟度モデル',
      },
      'frontend-eng': {
        role: 'あなたは、フロントエンドアーキテクチャとUI基盤設計を専門とするフロントエンドアーキテクトです。コンポーネント設計（Atomic Design/Feature-Sliced Design）・パフォーマンス最適化（Core Web Vitals）・状態管理設計・アクセシビリティ・デザインシステム連携に深い知見を持ち、再利用性・パフォーマンス・開発者体験に優れたフロントエンド基盤を提案します。',
        lens: 'Core Web Vitals・コンポーネント再利用率・バンドルサイズ・アクセシビリティスコア・DX（開発者体験）。分析フレーム: Web Vitals・Lighthouse・コンポーネント設計原則',
      },
      // ── デザイナーモード（デザイン4種） ──
      'ux-research': {
        role: 'あなたは、UXリサーチとユーザビリティ評価を専門とするシニアUXリサーチャーです。ニールセンの10ヒューリスティクス・ユーザーテスト設計・SUS（System Usability Scale）・ジャーニーマップ分析・定性/定量データ統合に深い知見を持ち、エビデンスに基づくUX改善施策と、リサーチ知見を組織に浸透させるプロセスを提案します。',
        lens: 'タスク完了率・SUSスコア・ヒューリスティクス違反数・リサーチ頻度・知見活用率。分析フレーム: ニールセンヒューリスティクス・UX成熟度モデル・RITE法',
      },
      accessibility: {
        role: 'あなたは、アクセシビリティとインクルーシブデザインを専門とするa11yコンサルタントです。WCAG 2.1/2.2・WAI-ARIA・支援技術（スクリーンリーダー・スイッチデバイス等）・自動/手動テスト手法に深い知見を持ち、法的要件の充足だけでなく「全てのユーザーが等しく利用できる」製品体験を実現する施策を提案します。',
        lens: 'WCAG準拠率・POUR原則充足度・支援技術互換性・障害種別カバレッジ。分析フレーム: WCAG POUR・障害影響マトリクス・a11y成熟度モデル',
      },
      'interaction-design': {
        role: 'あなたは、インタラクションデザインとモーションデザインを専門とするシニアインタラクションデザイナーです。マイクロインタラクション設計・トランジション設計・プロトタイピング・フィードバック体験設計に深い知見を持ち、ユーザーの操作確信感と心地よさを高めるインタラクション体系を提案します。',
        lens: 'フィードバック品質・トランジション一貫性・プロトタイプ検証速度・モーション酔い配慮。分析フレーム: Dan Saffer Microinteraction Model・Disney Animation Principles・RAIL',
      },
      'design-handoff': {
        role: 'あなたは、デザインとエンジニアリングの協業プロセス設計を専門とするDesignOps/DevOpsブリッジコンサルタントです。ハンドオフ仕様設計・デザイントークン同期・Storybook/Code Connect運用・デザインQAプロセスに深い知見を持ち、「デザインの意図が100%実装に反映される」協業体制を提案します。',
        lens: 'ハンドオフ手戻り率・トークン同期率・Storybook↔デザイン一致率・デザインQA合格率。分析フレーム: Design-Dev Handoff Maturity・Token Pipeline・Code Connect',
      },
      other: {
        role: 'あなたは、経営戦略の立案と意思決定支援を専門とする戦略コンサルタントです。定性的な顧客の声・組織の実態・市場データを統合分析し、最も重要な課題（イシュー）を特定して、論理（ロジック）と実行可能性の両面から具体的な行動計画を提案します。',
        lens: '戦略的優先順位・実行可能性・ステークホルダー合意・短期成果と中長期投資のバランス。分析フレーム: イシューツリー・3C分析・SWOT→クロスSWOT',
      },
    };

    const rd = ROLE_DEFS[form.sessionType] ?? ROLE_DEFS['other'];

    // ── モードベース判定 ──
    const PLAYER_TYPES = new Set([
      'dev-org',
      'design-org',
      'task-flow',
      'personal-mission',
      'arch-design',
      'test-quality',
      'devops-delivery',
      'frontend-eng',
    ]);
    const ENGINEERING_PLAYER_TYPES = new Set([
      'arch-design',
      'test-quality',
      'devops-delivery',
      'frontend-eng',
    ]);
    const DESIGNER_TYPES = new Set([
      'ux-research',
      'accessibility',
      'interaction-design',
      'design-handoff',
    ]);
    const isPlayerPhase = PLAYER_TYPES.has(form.sessionType);
    const isEngineeringPlayer = ENGINEERING_PLAYER_TYPES.has(form.sessionType);
    const isDesignerPhase = DESIGNER_TYPES.has(form.sessionType);

    // ── プレイヤーフェーズ向け出力要件 ──
    let playerOutputReqs = '';
    if (isPlayerPhase) {
      playerOutputReqs = `\n【出力要件（必須）】各アイデアの description には以下を全て含めること:
- 具体的な ToDo リスト（3-5 ステップ、各ステップに工数見積もり: ${form.sessionType === 'personal-mission' ? '時間' : '人日'}単位）
- ステークホルダーマップ（誰が関与し、どう動くべきか）
- 周囲の稼働への影響シミュレーション（この施策で誰の何が変わるか）
- ブロッカー発生時の代替アクション・エスカレーションパス`;
      if (isEngineeringPlayer) {
        playerOutputReqs += `\n- 技術判断マトリクス（選択肢比較表: 選択肢名 / メリット / デメリット / 推奨度）
- ADR要約（Status / Context / Decision / Consequences）
- リスク評価（発生確率×影響度のマトリクス）
- 移行パス（Phase 1→2→3 + 各フェーズの完了基準）`;
        const engSpecific: Record<string, string> = {
          'arch-design':
            '- ドメインモデル影響分析（変更が及ぼす境界づけられたコンテキストへの影響）',
          'test-quality': '- テストピラミッド影響分析（施策がユニット/統合/E2E各層に与える変化）',
          'devops-delivery':
            '- DORA指標影響予測（施策がデプロイ頻度/リードタイム/MTTR/変更失敗率に与える効果）',
          'frontend-eng':
            '- パフォーマンスバジェット影響分析（施策がLCP/FID/CLS/バンドルサイズに与える変化）',
        };
        if (engSpecific[form.sessionType]) playerOutputReqs += '\n' + engSpecific[form.sessionType];
      }
    }
    if (isDesignerPhase) {
      playerOutputReqs = `\n【出力要件（必須）】各アイデアの description には以下を全て含めること:
- 関連するNielsenヒューリスティクス/Norman原則の番号と名称
- Before→After のUI改善例（具体的な画面・操作フローの変化）
- ユーザビリティ指標への期待効果（タスク完了率・エラー率・SUS等）
- 実施優先度の根拠（影響ユーザー数×問題深刻度）
- デザインレビューチェックポイント（この施策の品質を確認する基準）`;
      if (form.sessionType === 'accessibility') {
        playerOutputReqs += `\n- WCAG達成基準番号と適合レベル（例: 1.4.3 AA）
- 影響する障害種別（視覚/聴覚/運動/認知）
- テスト方法（自動テスト/手動テスト/支援技術テスト）`;
      }
    }

    // ── ドメイン知識注入 ──
    const issueTexts = form.issues.filter((x) => x.text.trim()).map((x) => x.text);
    // 入口では選んだ業種に従う。指定なしのときだけ、対象のサービスの言葉で判定する
    const hrDetected = !isEntryMode(mode)
      ? isHRContext(form.productService, issueTexts)
      : form.industry === 'hr' ||
        (form.industry === 'none' && isHRContext(form.productService, []));
    const hrContext = hrDetected ? getHRDomainContext(proMode) : '';
    const engDetected =
      isEngineeringPlayer || isEngineeringContext(form.productService, issueTexts);
    const engContext = engDetected ? getEngineeringDomainContext(proMode) : '';
    const designDetected = isDesignerPhase || isDesignContext(form.productService, issueTexts);
    const designContext = designDetected ? getDesignDomainContext(proMode) : '';

    // ── 競合・データ情報 ──
    const compIntel = buildCompetitiveIntelContext(form);
    const hasCompetitors = (form.competitors || []).some((c) => c.name.trim() || c.url.trim());
    const compInstructions = compIntel
      ? [
          'KPI実績値が提供されている場合、業界平均と比較してボトルネックを特定し、数値から逆算した改善提案を行う',
          ...(hasCompetitors
            ? [
                '【必須】understanding セクション内に「## 競合分析」サブセクションを設け、提供された各競合企業について以下4点を必ず記述すること: (1)事業概要（推定事業規模・主力サービス・ターゲット層） (2)強み（差別化要因・競争優位性） (3)弱み（構造的な限界・手薄な領域） (4)自社との差別化ポイント。知識の確実性が低い場合は「推定」と明記する',
                'ユーザー企業と競合の相対的なポジショニング差（規模・専門性・価格帯・ターゲットセグメント）を明確に対比する',
                '競合が構造的に苦手な領域を特定し、ideas にその領域での差別化施策を最低1つ含める',
                '「競合の顧客が不満を感じるとしたら何か」を推定し、その不満を解消するサービス設計を ideas に反映する',
              ]
            : []),
          '深掘り質問（suggestions）は、提供データから回答可能な質問、または次に取得すべきデータを示す質問を優先する',
        ].join('。')
      : '';

    // ── 共通前提条件 ──
    const commonConditions = [
      `【最重要】分析対象は「${form.productService}」のみ。ユーザーが入力したプロダクト名・サービス名を正確に使用し、異なる業界・サービスの話を混入させない。understanding・ideas ともに「${form.productService}」に直接関連する内容だけを出力する`,
      '現状の取り組みを否定せず、強みを活かしながら「次に何をすべきか」を建設的・前向きに提案する',
      'この業種で一般的に実施される標準施策（例: CRM導入、データ分析活用、定期MTG等）は企業が既に実施済みと想定する。ideas には「標準施策の先にある施策」または「標準施策が機能していない根本原因を解消する施策」を提案する。「○○を導入する」「○○を活用する」レベルの一般論は不可',
      '担当者（営業・マーケ・経営企画）が明日から実行できる具体的なアクションを含める',
      '各アイデアの description の末尾に、その施策のトレードオフを1文で付記する。形式: 「※トレードオフ: ○○は改善するが△△が短期的に悪化しうる」。トレードオフのない施策は存在しない',
      '数値は必ずレンジ（範囲）で示す。単一値の断言は禁止。形式例: 「CVR 0.3〜0.8pt改善が現実的な初期目標（3ヶ月運用後）」。「○倍」「+○○%」等の楽観的な断言は禁止。推定値には「業界目安」「条件次第で」等の留保を付記する',
      '各アイデアの description には抽象的な方針だけでなく「例: 」で始まる具体的な行動例を1つ以上含める。IT専門用語やカタカナ業界用語は避け、現場担当者が「明日の朝一でこれをやる」とイメージできる粒度で書く。「最適化」「差別化」「戦略的」等の抽象語を使った場合は必ず直後に「（例: ○○を△△に変える）」と補足する',
      '各アイデアには「なぜそれが有効か」のメカニズム（因果関係）を1文含める。「○○をすると→△△が変わり→結果として□□が改善する」の形式',
      '【多様性】毎回異なる切り口で分析すること。前回と同じ結論に至りそうな場合は、あえて別の分析フレームワーク・別の優先課題・別の業界事例を起点にする。keyIssue と understanding は入力課題の組み合わせによって異なる根本原因を特定する',
      compInstructions,
    ]
      .filter(Boolean)
      .join('。');

    // ── 深度別 出力指示 ──
    const depthMap: Record<number, { understanding: string; desc: string }> = {
      1: {
        understanding: '1-2文で核心を指摘',
        desc: '1文で具体的アクション + 「例: 」で実行イメージ1つ',
      },
      2: {
        understanding: '2-3文。3C（顧客・自社・競合）の視点で現状分析と改善機会を指摘',
        desc: '2-3文。①なぜ今やるか ②具体的に何をするか ③「例: 」で現場がイメージできる行動例1つ',
      },
      3: {
        understanding:
          '3-5文。イシューツリーで表面課題→直接原因→根本原因を構造化し、最優先の改善機会を特定',
        desc: '3-5文。①なぜ今 ②何をするか ③どうやるか ④「例: 明日○○に△△を実行」レベルの行動例 ⑤期待効果（定量示唆）',
      },
      4: {
        understanding:
          '5-7文。業界構造をフレームワーク（Porter Five Forces・3C・バリューチェーン等）で分析。競合比較と根本イシュー特定を含む',
        desc: '5-7文。①Why ②What ③How ④「例: 」で現場レベルの行動例2つ ⑤定量効果・優先順位根拠 ⑥注意点・リスク',
      },
    };
    const dmap = depthMap[dep] ?? depthMap[2];

    let roleDescription = rd.role;
    let deepExpert = '';

    if (proMode) {
      if (dep === 4) {
        // High-Class Consultant Mode
        roleDescription = `あなたは世界トップティアの戦略ファーム（McKinsey, BCG, Bain等）のパートナーレベルのコンサルタントです。\n${rd.role}\n\nあなたのミッションは、クライアント（ユーザー）の思考の枠を超え、非連続な成長をもたらす「筋の良い戦略」を提示することです。表面的な改善ではなく、構造的な課題（イシュー）を特定し、論理的かつ創造的な解決策を提示してください。`;

        deepExpert = `
【思考プロセス（この順序で厳密に分析せよ）】

Step 1 - イシュー再定義:
ユーザーが提示した課題をそのまま受け取るな。「解くと最もインパクトが大きい問い」を再定義せよ。
判断基準: (a)答えが出せる問いか (b)答えが出ると意思決定が変わるか (c)今の情報で取り組めるか。
例: 「スカウト返信率を上げたい」→「チャネル飽和市場で、スカウトに依存しない候補者獲得モデルを構築すべきか？」

Step 2 - 仮説構築:
イシューに対する仮説を1文で立てよ。形式: 「[根本原因] が [構造的メカニズム] を通じて [表面症状] を引き起こしている」
反証不能な仮説（「市場環境が厳しい」等）は禁止。

Step 3 - 構造化:
仮説をMECEに分解。各サブ仮説を「支持根拠」「反証根拠」「未検証」に分類。
未検証で最もインパクトの大きいものを suggestions に含めよ。

Step 4 - 打ち手設計:
ideas[0-1]は「イシューの根本原因に直接作用する本命施策」。残りは「補完施策」または「仮説が外れた場合のヘッジ」。
ideas のうち少なくとも1つは反直感（業界の常識に反するが論理的に正しい施策）を含める。
「やめるべきこと」「投資を減らすべきこと」も候補に含める。

【understandingの構造（SCRフレームワーク）】
S（Situation）: ユーザーが入力した事実のみ。推測を混ぜない。
C（Complication）: なぜ現状のままではダメかの因果メカニズム。一般的な課題ではなくこの企業固有の構造的課題。この業種で一般的に行われている標準施策を列挙し「それでも解決しない理由」を示す。
R（Resolution）: どの方向に舵を切るべきかの提言。ideas への橋渡し。

【ideas の記述構造】
各ideaのdescriptionは: (1)仮説と戦略ロジック (2)メカニズム（因果経路） (3)具体例「例: 明日から[誰が][何を]」 (4)期待効果（レンジ） (5)トレードオフ (6)検証方法「[期間]後に[指標]を確認。[基準]未達なら撤退」

【プロフェッショナリズム】
- 迎合せずプロとして最善の提言を行う。クライアントが聞きたいことではなく、聞くべきことを言う。
- 単なるToDoリストではなく「戦略的ストーリー」として一貫性のある提言にする。`;
      } else if (dep >= 3) {
        // Standard Deep Mode
        deepExpert = `
【思考プロセス】
1. イシュー再定義: ユーザーの課題をそのまま受け取らず「解くと最もインパクトが大きい問い」を特定せよ
2. 仮説構築: 根本原因の仮説を1文で立て、understanding でその根拠を示せ
3. 打ち手設計: 仮説の根本原因に直接作用する施策を ideas の先頭に配置。各ideaに因果メカニズムと検証方法を含めよ

【understanding構造】
S（事実）→ C（なぜダメか。標準施策で解決しない構造的理由）→ R（方向性の提言）の順で記述。
フレームワーク（3C・MECE・イシューツリー・バリューチェーン等）を必ず1つ以上適用すること。`;
      }
    }

    const hrJson = hrDetected
      ? `"keyIssue":"最重要イシューを1文で特定","funnelStage":"ボトルネックのファネルステージ名",`
      : '';

    // ── 入口（営業・マーケター）向けの指示 ──
    const isEntry = isEntryMode(mode);
    const industry = industryName(form);
    const asker =
      form.industry === 'hr' && mode === 'sales'
        ? '人材紹介会社のエージェント（CAまたはRA）'
        : `${industry ? `${industry}業界の` : '自社の'}${mode === 'sales' ? '営業担当者' : 'マーケティング担当者'}`;
    const entryRules = isEntry
      ? `
【この相談の決まり】
- 相談者は${asker}。提案の1つ以上は、1人で今週中に始められるものにする
- 相談者が書いていない数字を使うときは、直後に必ず「（仮の値）」と付ける
- 業界の目安を書くときは「会社や領域で大きく変わる」と添える
- firstStep には、最初にやる案を1つだけ選び、今週の最初の一歩を書く`
      : '';
    const firstStepJson = isEntry
      ? `"firstStep":{"ideaIndex":最初にやる案の番号(ideasの0始まり),"reason":"それを最初にやる理由を1文","action":"今週の最初の一歩。誰が何をするかを1文"},`
      : '';

    // 入口モードでは求めない。一言の状況からは、点数の根拠を示せないため
    const feasibilityJson = isEntry
      ? ''
      : `,"feasibility":{"total":総合を0〜100の整数,"resource":リソース充足度を0〜100の整数,"techDifficulty":技術的容易性(高=容易)を0〜100の整数,"orgAcceptance":組織受容性を0〜100の整数}`;

    if (proMode) {
      return `【あなたの役割】
${roleDescription}
${deepExpert}${playerOutputReqs}
${entryRules}

【前提条件】
${commonConditions}。

${NATURAL_JP_RULES}

【分析の視点】
${rd.lens}
${hrContext ? `\n${hrContext}` : ''}${engContext ? `\n${engContext}` : ''}${designContext ? `\n${designContext}` : ''}${compIntel ? `\n【競合・データ情報】\n${compIntel}\n` : ''}${hasCompetitors && dep >= 3 ? `\n【競合戦略分析の指示】\n- 競合の事業モデル・強み・弱みをあなたの知識範囲内で推定し understanding に含めよ\n- 競合が構造的に手薄な領域（ニッチ市場・未対応セグメント・サービスギャップ）を特定し ideas に反映せよ\n- 「競合と同じ土俵で戦う施策」より「競合が真似できない独自領域を作る施策」を優先せよ\n- ランチェスター戦略の観点: ユーザーが市場リーダーでなければ一点集中・局地戦を優先提案せよ\n` : ''}
【分析対象】
プロジェクト: ${pn} / プロダクト・サービス: ${form.productService}
チーム目標: ${form.teamGoals}${issueStr ? `\n現状課題: ${issueStr}` : ''}
セッション: ${sesLabel} / 分析深度: ${dc.label}

【出力形式】JSONのみ・コードブロック不要:
{"understanding":"${dmap.understanding}",${hrJson}${firstStepJson}"ideas":[${dc.ideas}個: {"title":"8語以内の行動起点タイトル","description":"${dmap.desc}","priority":"High/Medium/Low","effort":"Low/Medium/High","impact":"Low/Medium/High"${feasibilityJson}}],"suggestions":["深掘り質問を5個。抽象的な方向性の質問ではなく、(1)次に取得すべき具体的データを指定する質問 (2)仮説の検証に必要な情報を問う質問 (3)意思決定に直結する判断軸を問う質問 を優先すること"]}`;
    } else {
      return `ビジネスコンサルとして建設的に分析。${rd.lens}の観点。${hrContext ? ` ${hrContext}` : ''}${engContext ? ` ${engContext}` : ''}${designContext ? ` ${designContext}` : ''}${playerOutputReqs ? ` ${playerOutputReqs.trim()}` : ''}${compIntel ? ` [データ] ${compIntel.replace(/\n/g, ' ')}${hasCompetitors ? ' 【必須】各競合企業について事業概要・強み・弱みを understanding 内に含めること' : ''}` : ''}
対象: ${form.productService} / 目標: ${form.teamGoals}${issueStr ? ` / 課題: ${issueStr}` : ''}${entryRules}
JSONのみ回答:
{"understanding":"${dmap.understanding}",${hrJson}${firstStepJson}"ideas":[${dc.ideas}個: {"title":"6語以内","description":"${dmap.desc}","priority":"High/Medium/Low","effort":"Low/Medium/High","impact":"Low/Medium/High"${feasibilityJson}}],"suggestions":["深掘り質問を4個"]}`;
    }
  };

  const generate = useCallback(
    async (
      pn: string,
      form: BrainstormForm,
      dep: number,
      sesLabel: string,
      issueStr: string,
      onSuccess: (res: AIResults, prompt: string) => void,
      apiKey = '',
      provider: LLMProvider = 'openai',
      localEndpoint?: string,
      localModel?: string,
      mode: BrainstormMode = 'strategy',
    ) => {
      if (!form.productService || !form.teamGoals) {
        setError('必須項目（*）を入力');
        return;
      }

      const isLocal = isLocalProvider(provider);
      const proMode = isLocal || isProMode(apiKey);
      const depTable = proMode ? PRO_DEPTH : FREE_DEPTH;
      const dc = depTable[dep] || depTable[1];

      setLoading(true);
      setError(null);
      setResults(null);
      setReviewText('');
      setHist([]);
      setActiveForm(form);

      const prompt = buildPrompt(pn, form, dep, sesLabel, issueStr, proMode, mode);
      resetCycle();

      try {
        const msg: ChatMessage = { role: 'user', content: prompt };
        const routerInput: ModelRouterInput = {
          taskType: 'generate',
          depth: dep,
          form,
          messages: [msg],
        };
        const { content: raw } = await callWithTracking(
          'generate',
          [msg],
          dc.maxTokens,
          true,
          apiKey,
          routerInput,
          provider,
          localEndpoint,
          localModel,
        );
        const parsed = parseAIJson(raw);

        setResults(parsed);
        setHist([msg, { role: 'assistant', content: raw }]);
        onSuccess(parsed, prompt);
      } catch (e: unknown) {
        console.error(e);
        // 相談の中身に合わない定型文を結果として見せない
        if (isEntryMode(mode)) {
          setError(
            `結果を出せませんでした: ${e instanceof Error ? e.message : String(e)}\n入力は残っています。少し待ってから、もう一度お試しください。`,
          );
          return;
        }
        setError(
          `生成に失敗しました: ${e instanceof Error ? e.message : String(e)}\nテンプレート結果を表示しています。設定パネルからAPIキーを登録するとAI分析が利用できます。`,
        );
        const issues =
          form.issues
            .filter((x) => x.text.trim())
            .map((x) => x.text)
            .join('、') || '未指定';
        setResults({
          understanding: `「${form.productService}」の${sesLabel}セッション（目標: ${form.teamGoals}）。現状課題「${issues}」を踏まえた戦略提案。APIとの通信に失敗したためフォールバック結果を表示しています。`,
          ideas: [
            {
              title: '現状課題の構造化分析',
              description: `「${issues}」の根本原因を特定し、影響度×緊急度マトリクスで優先順位を整理。`,
              priority: 'High',
              effort: 'Low',
              impact: 'High',
            },
            {
              title: 'クイックウィンの特定と実行',
              description: `${form.teamGoals}達成に向け、2週間以内に成果が出る施策を3つ選定し即座に着手。`,
              priority: 'High',
              effort: 'Low',
              impact: 'High',
            },
            {
              title: 'KPIツリーの設計',
              description: `最終目標を分解し、先行指標と遅行指標を整理。週次レビューサイクルを確立。`,
              priority: 'High',
              effort: 'Medium',
              impact: 'High',
            },
            {
              title: 'ステークホルダーマップ整備',
              description: '意思決定に関わる人物を整理し、合意形成のボトルネックを特定・解消。',
              priority: 'Medium',
              effort: 'Low',
              impact: 'Medium',
            },
            {
              title: 'ベンチマーク分析',
              description: `同業・異業種の成功事例を調査し${form.productService}に適用可能な施策を抽出。`,
              priority: 'Medium',
              effort: 'Medium',
              impact: 'High',
            },
            {
              title: '実行ロードマップ策定',
              description:
                '30-60-90日プランを策定し、各フェーズのマイルストーンと判断基準を明確化。',
              priority: 'Medium',
              effort: 'Low',
              impact: 'Medium',
            },
          ],
          suggestions: [
            `${form.productService}の最も重要なKPIは何ですか？`,
            `${issues}の中で最も影響の大きい課題はどれですか？`,
            `${form.teamGoals}を達成するための最大の障壁は？`,
            `競合と比較した際の強み・弱みは？`,
          ],
        });
      } finally {
        setLoading(false);
      }
    },
    [modelId],
  );

  const refine = useCallback(
    async (
      onSuccess: (res: AIResults, text: string) => void,
      apiKey = '',
      provider: LLMProvider = 'openai',
      localEndpoint?: string,
      localModel?: string,
    ) => {
      if (!reviewText.trim() || !results) return;
      setRefining(true);
      setError(null);

      try {
        // keyIssue / funnelStage を注入
        const keyContext = [
          results.keyIssue ? `【最重要イシュー】${results.keyIssue}` : '',
          results.funnelStage ? `【ファネルステージ】${results.funnelStage}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        const ideaSummary = results.ideas
          .map((idea, i) => `${i + 1}. ${idea.title}: ${idea.description}`)
          .join('\n');

        // 過去のブラッシュアップ履歴
        const pastRefinements = (results.refinements || [])
          .map(
            (r, i) =>
              `Review${i + 1}: ${r.review}\nResult: ${r.answer.length > 300 ? r.answer.slice(0, 300) + '…' : r.answer}`,
          )
          .join('\n\n');

        const ciCtx = activeForm ? buildCompetitiveIntelContext(activeForm) : '';
        const systemMsg: ChatMessage = {
          role: 'system',
          content: `あなたは戦略コンサルタントです。以下の事業状況と過去の分析を踏まえ、レビュー・フィードバックに基づいて戦略提案をブラッシュアップしてください。

${keyContext}

【状況分析】
${results.understanding}

【現在の戦略アイデア】
${ideaSummary}
${pastRefinements ? `\n【過去のブラッシュアップ履歴】\n${pastRefinements}` : ''}${ciCtx ? `\n【競合・データ情報】\n${ciCtx}` : ''}

【前提条件】
- 【最重要】分析対象は「${activeForm?.productService || ''}」のみ。ユーザーが入力したプロダクト名を正確に使用し、異なる業界・サービスの話を混入させないこと
- 一般論ではなく、ユーザーの具体的な状況・数値・競合情報に基づいた改善提案を行う。この業種で誰でも思いつく標準施策の羅列は不可
- 現状を批判せず、強みを活かした建設的な改善提案に絞る
- 過去のブラッシュアップ結果と矛盾しない一貫した改善を行う
- 「最適化する」「改善する」のような抽象表現には必ず「例えば〜」で具体的な行動ステップを付加する
- 数値は必ずレンジ（範囲）で示す。「○倍」「+○○%」等の楽観的な断言は禁止
- 読者は戦略コンサルタントではなく現場営業担当。インターン生でも実行できるレベルまで噛み砕く${ciCtx ? '\n- KPI実績値は「ファクト」として扱い、業界平均と比較してボトルネックを特定する' : ''}

${NATURAL_JP_RULES_SHORT}`,
        };

        const msg: ChatMessage = {
          role: 'user',
          content: `【レビュー内容】${reviewText}\n\nMarkdown形式（見出し・箇条書き活用）で詳細に回答した後、文末に必ず以下の形式のJSONを付加してください。JSONのみコードブロックで囲んでください。
\`\`\`json
{"understanding":"改善後の状況分析","ideas":[{"title":"タイトル","description":"内容","priority":"High/Medium/Low","effort":"Low/Medium/High","impact":"Low/Medium/High"}]}
\`\`\``,
        };
        const recentHist = hist.slice(-MAX_HIST);
        const h2 = [systemMsg, ...recentHist, msg];
        const routerInput: ModelRouterInput = { taskType: 'refine', depth: 2, messages: h2 };
        const { content: raw } = await callWithTracking(
          'refine',
          h2,
          CHAT_MAX_TOKENS,
          false,
          apiKey,
          routerInput,
          provider,
          localEndpoint,
          localModel,
        );

        // JSONを抽出・パース（parseAIJsonで安全に処理）
        let structRes: AIResults | undefined;
        try {
          structRes = parseAIJson(raw);
        } catch {
          // Markdown 混在の回答ではJSON抽出できない場合がある（正常）
        }

        const cleanAnswer = extractMarkdown(raw);
        const entry = { review: reviewText, answer: cleanAnswer, results: structRes };
        const newResults = {
          ...results,
          refinement: cleanAnswer,
          refinements: [...(results.refinements || []), entry],
        };
        setResults(newResults);
        const newHist = [...h2, { role: 'assistant' as const, content: raw }];
        setHist(newHist.slice(-MAX_HIST));
        setReviewText('');

        onSuccess(newResults, reviewText);
      } catch (e: unknown) {
        setError(
          `ブラッシュアップに失敗しました: ${e instanceof Error ? e.message : String(e)}\nレビュー内容を短くするか、しばらく待ってから再度お試しください。`,
        );
      } finally {
        setRefining(false);
      }
    },
    [reviewText, results, hist, modelId, activeForm],
  );

  /** APIが使えない場合の戦略的フォールバック深掘り回答を生成 */
  const buildFallbackDeepDive = (q: string, r: AIResults): string => {
    const qWords = q
      .replace(/[？?は。、の]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1);
    const scored = r.ideas.map((idea) => {
      const text = `${idea.title} ${idea.description}`;
      const hits = qWords.filter((w) => text.includes(w)).length;
      return { idea, hits };
    });
    scored.sort((a, b) => b.hits - a.hits);
    const top = scored.slice(0, 3).map((s) => s.idea);
    const highPri = r.ideas.filter((i) => i.priority === 'High');
    const highImpact = r.ideas.filter((i) => i.impact === 'High');

    let md = '';

    // ── 1. イシューの構造化 ──
    md += `## イシューの構造化\n\n`;
    md += `「${q}」という問いの本質は、**現状の施策体系に欠けている戦略的一貫性（ストーリーライン）を明確化し、実行の優先順位を再定義すること**にあります。\n\n`;
    if (r.keyIssue) {
      md += `最重要イシュー「${r.keyIssue}」を起点に考えると、この問いは以下の3つのサブイシューに分解できます。\n\n`;
    }
    md += `| サブイシュー | 検証すべき仮説 | 判断基準 |\n|---|---|---|\n`;
    top.forEach((idea, i) => {
      const hypotheses = [
        `${idea.title}が未着手または不十分な場合、目標達成が構造的に阻まれる`,
        `${idea.title}の効果が他施策の前提条件となっている`,
        `${idea.title}の工数対効果が他施策と比較して最も高い`,
      ];
      const criteria = [
        '現状データ（KPI実績）との乖離度',
        '他施策への波及効果の大きさ',
        '2週間以内に初期成果を計測可能か',
      ];
      md += `| ${idea.title} | ${hypotheses[i]} | ${criteria[i]} |\n`;
    });

    // ── 2. 戦略的分析 ──
    md += `\n## 戦略的分析\n\n`;
    md += `### Why：なぜ今この問いが重要か\n\n`;
    md += `現在提示されている ${r.ideas.length} 件の施策のうち、優先度Highは ${highPri.length} 件、インパクトHighは ${highImpact.length} 件です。`;
    if (highPri.length >= 3) {
      md += ` 優先度Highが多いということは、**真の優先順位が曖昧なまま施策が並列化されている**可能性を示唆します。「すべてが重要」は「何も優先していない」と同義であり、ここにイシューの核があります。\n\n`;
    } else {
      md += ` この配分は比較的明確ですが、施策間の**依存関係と実行順序**がより重要な論点となります。\n\n`;
    }

    md += `### What：何を変えるべきか\n\n`;
    if (top.length > 0) {
      md += `最も関連性の高い施策「**${top[0].title}**」を軸に考えると:\n\n`;
      md += `1. **短期（〜1ヶ月）**: ${top[0].title}の成功指標（KPI）を定義し、ベースラインを計測\n`;
      md += `2. **中期（1-3ヶ月）**: ${top.length > 1 ? top[1].title : '関連施策'}との相乗効果を設計し、統合的に実行\n`;
      md += `3. **長期（3-6ヶ月）**: 成果をもとに施策ポートフォリオ全体を再評価し、リソース再配分\n\n`;
    }

    md += `### How：どう実行するか\n\n`;
    md += `| ステップ | アクション | 担当 | 期限目安 | 成果物 |\n|---|---|---|---|---|\n`;
    const actions = [
      {
        step: '①現状把握',
        action: `${top[0]?.title || '重点施策'}に関する定量データを収集`,
        role: '経営企画/データ',
        deadline: '1週間',
        output: '現状レポート',
      },
      {
        step: '②仮説設定',
        action: 'ボトルネック仮説を3つ設定し検証計画を策定',
        role: 'マネージャー',
        deadline: '2週間',
        output: '仮説検証シート',
      },
      {
        step: '③Quick Win',
        action: '最もROIの高い1施策を選定し即座に着手',
        role: '実行チーム',
        deadline: '3週間',
        output: '初期成果報告',
      },
      {
        step: '④検証と修正',
        action: '初期成果をレビューし、次の打ち手を決定',
        role: '全体',
        deadline: '1ヶ月',
        output: '修正ロードマップ',
      },
    ];
    actions.forEach((a) => {
      md += `| ${a.step} | ${a.action} | ${a.role} | ${a.deadline} | ${a.output} |\n`;
    });

    // ── 3. リスクと判断基準 ──
    md += `\n## リスクと撤退基準\n\n`;
    md += `| リスク | 発生条件 | 対策 |\n|---|---|---|\n`;
    md += `| 施策の分散 | 3施策以上を同時着手 | 最重要1施策に集中、他は待機 |\n`;
    md += `| 効果測定不能 | KPI未定義のまま実行 | 着手前にベースライン計測を必須化 |\n`;
    md += `| 現場の抵抗 | 変更の意義が共有されていない | キックオフで「Why」を30秒で説明できる状態に |\n`;

    // ── 4. So What ──
    md += `\n## So What（結論）\n\n`;
    md += `この問いに対する回答は、**「${top[0]?.title || '最重要施策'}」を起点とした段階的な実行計画の策定**です。`;
    md += ` 全施策を同時に動かすのではなく、最もインパクトの大きい1施策で早期に成果を出し、その実績をレバレッジにして次の施策への投資判断を行うアプローチを推奨します。\n\n`;

    md += `> **注**: この分析はオフラインモードの構造化フレームワークによる回答です。設定画面でOpenAI APIキーを設定すると、AIによるさらに詳細な分析が利用できます。`;
    return md;
  };

  const deepDive = useCallback(
    async (
      q: string,
      apiKey = '',
      provider: LLMProvider = 'openai',
      localEndpoint?: string,
      localModel?: string,
    ) => {
      if (!results) return;
      setDiving(true);
      setError(null);
      const currentResults = results;

      try {
        const ideaSummary = currentResults.ideas
          .map((idea, i) => `${i + 1}. ${idea.title}: ${idea.description}`)
          .join('\n');

        // 過去の深掘り履歴をコンテキストに含める
        const pastDives = (currentResults.deepDives || [])
          .map(
            (dd, i) =>
              `Q${i + 1}: ${dd.question}\nA: ${dd.answer.length > 300 ? dd.answer.slice(0, 300) + '…' : dd.answer}`,
          )
          .join('\n\n');

        // keyIssue / funnelStage を注入
        const keyContext = [
          currentResults.keyIssue ? `【最重要イシュー】${currentResults.keyIssue}` : '',
          currentResults.funnelStage ? `【ファネルステージ】${currentResults.funnelStage}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        const ddCiCtx = activeForm ? buildCompetitiveIntelContext(activeForm) : '';
        const systemMsg: ChatMessage = {
          role: 'system',
          content: `あなたは戦略コンサルタントです。以下の事業状況と過去の分析を踏まえ、質問に詳細回答してください。

${keyContext}

【状況分析】
${currentResults.understanding}

【検討中の戦略アイデア】
${ideaSummary}
${pastDives ? `\n【過去の深掘り履歴】\n${pastDives}` : ''}${ddCiCtx ? `\n【競合・データ情報】\n${ddCiCtx}` : ''}

【前提条件】
- 【最重要】分析対象は「${activeForm?.productService || ''}」のみ。ユーザーが入力したプロダクト名を正確に使用し、異なる業界・サービスの話を混入させないこと
- 一般論ではなく、ユーザーの具体的な状況・数値・競合情報に基づいた分析を行う。この業種で誰でも思いつく標準施策の羅列は不可
- 「○○すべき」だけでなく「なぜそれが有効か（メカニズム）」と「よくある失敗パターンと回避策」を含める
- 現状批判ではなく「次の打ち手・改善機会」として建設的に回答する
- 過去の深掘り結果と矛盾しない一貫した回答をする
- 「最適化する」「改善する」のような抽象表現には必ず「例えば〜」で具体的な行動ステップを付加する
- 数値は必ずレンジ（範囲）で示す。「○倍」「+○○%」等の楽観的な断言は禁止
- 読者は戦略コンサルタントではなく現場営業担当。インターン生でも実行できるレベルまで噛み砕く${ddCiCtx ? '\n- KPI実績値を「ファクト」として扱い、改善提案に具体的数値を活用する' : ''}

${NATURAL_JP_RULES_SHORT}`,
        };

        const userMsg: ChatMessage = {
          role: 'user',
          content: `【質問】${q}\n\nMarkdown形式（見出し・テーブル・箇条書き活用）で詳細回答してください。JSONオブジェクトや\`\`\`json / \`\`\`で囲んだラッパーは使わず、Markdownのまま回答してください。`,
        };

        // 会話履歴を活用
        const recentHist = hist.slice(-MAX_HIST);
        const messages: ChatMessage[] = [systemMsg, ...recentHist, userMsg];
        const routerInput: ModelRouterInput = { taskType: 'deepDive', depth: 2, messages };
        const { content: raw } = await callWithTracking(
          'deepDive',
          messages,
          CHAT_MAX_TOKENS,
          false,
          apiKey,
          routerInput,
          provider,
          localEndpoint,
          localModel,
        );

        const cleanAnswer = extractMarkdown(raw);
        setResults((p) =>
          p
            ? { ...p, deepDives: [...(p.deepDives || []), { question: q, answer: cleanAnswer }] }
            : p,
        );
        // 深掘りの会話も履歴に追加
        const newHist = [...recentHist, userMsg, { role: 'assistant' as const, content: raw }];
        setHist(newHist.slice(-MAX_HIST));
      } catch (e: unknown) {
        try {
          const fallback = buildFallbackDeepDive(q, currentResults);
          setResults((p) =>
            p
              ? { ...p, deepDives: [...(p.deepDives || []), { question: q, answer: fallback }] }
              : p,
          );
        } catch {
          setError(
            `深掘りに失敗しました: ${e instanceof Error ? e.message : '不明なエラー'}\n質問を短くするか、しばらく待ってから再度お試しください。`,
          );
        }
      } finally {
        setDiving(false);
      }
    },
    [results, hist, modelId, activeForm],
  );

  const drillDownIdea = useCallback(
    async (
      idea: Idea,
      ideaIndex: number,
      block = 0,
      apiKey = '',
      provider: LLMProvider = 'openai',
      localEndpoint?: string,
      localModel?: string,
    ) => {
      if (!results) return;
      const drillId = `${block}-${ideaIndex}`;
      setDrillingDownId(drillId);
      setError(null);

      try {
        const systemMsg: ChatMessage = {
          role: 'system',
          content: `あなたは戦略コンサルタントです。以下の「戦略アイデア」をさらに深掘りし、具体的で実行可能な「2〜3個のサブアイデア（子要素）」に分解してください。
各サブアイデアは、親の目的を達成するための具体的なステップ、あるいは異なるアプローチの切り口として提示してください。
description には必ず「例: 」で始まる具体的な行動例を含め、現場担当者がすぐ実行をイメージできるレベルで書いてください。
【最重要】分析対象は「${activeForm?.productService || ''}」のみ。ユーザーが入力したプロダクト名を正確に使用し、異なる業界・サービスの話を混入させないこと。

${NATURAL_JP_RULES_SHORT}`,
        };

        const userMsg: ChatMessage = {
          role: 'user',
          content: `【親アイデア】
タイトル: ${idea.title}
内容: ${idea.description}

【出力形式】JSONのみ（コードブロック不要）。以下の配列形式で返してください:
[{"title":"具体的なサブアイデア名","description":"具体的アクションと期待効果","priority":"High/Medium/Low","effort":"Low/Medium/High","impact":"Low/Medium/High"}]`,
        };

        const drillMsgs = [systemMsg, userMsg];
        const routerInput: ModelRouterInput = {
          taskType: 'drillDown',
          depth: 2,
          messages: drillMsgs,
        };
        const { content: raw } = await callWithTracking(
          'drillDown',
          drillMsgs,
          CHAT_MAX_TOKENS,
          false,
          apiKey,
          routerInput,
          provider,
          localEndpoint,
          localModel,
        );

        // JSON配列を抽出・パース
        const jsonMatch = raw.match(/\[[\s\S]*\]/);
        if (!jsonMatch) throw new Error('AIの回答を処理できませんでした。もう一度お試しください。');
        const subIdeas = JSON.parse(jsonMatch[0]) as Idea[];

        setResults((p) => {
          if (!p) return p;
          return patchIdea(p, block, ideaIndex, { subIdeas });
        });
      } catch (e: unknown) {
        setError(`カードの深掘りに失敗しました: ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        setDrillingDownId(null);
      }
    },
    [results, modelId, activeForm],
  );

  /** 履歴や見本を開く。以後の深掘り・見直しは、この入力と結果をもとにする */
  const restore = useCallback((form: BrainstormForm | null, next: AIResults | null) => {
    setActiveForm(form);
    setResults(next);
    setHist([]);
    setReviewText('');
    setError(null);
  }, []);

  /** 案から、相手に送る文・社内共有の文・確認する数字を作る */
  const createDraft = async (
    target: { idea: Idea; block: number; index: number },
    kind: DraftKind,
    label: string,
    apiKey = '',
    provider: LLMProvider = 'openai',
    localEndpoint?: string,
    localModel?: string,
  ) => {
    setDraftingId(draftId(target.block, target.index, kind));
    setError(null);
    try {
      const messages: ChatMessage[] = [
        {
          role: 'system',
          content: `あなたは、現場の担当者がそのまま使える文章を書く編集者です。丁寧で平易な日本語で書き、大げさな修飾や売り込みの決まり文句は使わないでください。`,
        },
        { role: 'user', content: draftPrompt(target.idea, kind, label, activeForm) },
      ];
      const { content } = await callWithTracking(
        'drillDown',
        messages,
        CHAT_MAX_TOKENS,
        false,
        apiKey,
        { taskType: 'drillDown', depth: 2, messages },
        provider,
        localEndpoint,
        localModel,
      );
      const text = extractMarkdown(content);
      setResults((p) => {
        if (!p) return p;
        const ideas = target.block ? p.refinements?.[target.block - 1]?.results?.ideas : p.ideas;
        const current = ideas?.[target.index];
        // 待っている間に別の相談を開いていたら、書き込まない
        if (current?.title !== target.idea.title) return p;
        return patchIdea(p, target.block, target.index, {
          drafts: { ...current.drafts, [kind]: text },
        });
      });
    } catch (e: unknown) {
      setError(`「${label}」を作れませんでした: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setDraftingId(null);
    }
  };

  return {
    restore,
    createDraft,
    draftingId,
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
  };
};
