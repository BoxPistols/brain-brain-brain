# アーキテクチャ仕様

## 概要

BrainBrainBrain は、営業とマーケター向けの戦略ブレインストーミング SPA。人材紹介は専用の課題と知識を持つ。
ユーザーが課題・目標を入力すると、AI が状況分析と戦略アイデアを生成する。

## 技術スタック

| カテゴリ | 技術 | ADR |
|---------|------|-----|
| フレームワーク | React 18 | [ADR-001](../decisions/001-spa-with-vite.md) |
| 言語 | TypeScript（strict mode） | — |
| ビルド | Vite 5 | [ADR-001](../decisions/001-spa-with-vite.md) |
| スタイリング | Tailwind CSS 3 | [ADR-002](../decisions/002-tailwind-over-mui.md) |
| テスト | Vitest | — |
| アイコン | Lucide React | — |
| PDF | html2pdf.js | [ADR-004](../decisions/004-client-side-export.md) |
| PPTX | pptxgenjs | [ADR-004](../decisions/004-client-side-export.md) |
| パスエイリアス | `@/*` → `src/*` | — |

## コンポーネントツリー

```
App.tsx
├── HeaderBar          — タイトル、モデル選択、テーマ切替、設定ボタン
├── EntrySwitcher      — 入口の切替（営業/マーケター/その他の用途）
├── ContinueCard       — 前回の相談の続き
├── EntryForm          — 営業・マーケター用の入力（業種、課題、今の状況）
├── ProjectForm        — その他の用途の入力フォーム（セッション種別、目標、課題、深度）
│   ├── ModeSwitcher   — 3モード切替（戦略/プレイヤー/デザイナー）
│   ├── PurposeCards   — モード別クラスターカード選択
│   └── IssueRow       — 動的な課題行（テキスト + 詳細 + サブ課題）
├── AppFooter          — 作者・GitHub・Sumiへのリンク
├── ResultsPane        — AI分析結果表示（モード別タイトル）
│   ├── FirstStepCard  — まず今週やること
│   ├── AnalysisBlock  — 状況分析 + 最重要イシュー
│   ├── ResultCard[]   — アイデアカード（優先度/工数/インパクト/実現可能性）
│   │   ├── FeasibilityBar — 4D 実現可能性バー
│   │   └── IdeaActions — 文の作成、進み具合、結果メモ
│   ├── DeepDive       — 深掘り Q&A セクション
│   └── Refinement     — ブラッシュアップセクション
├── PreviewModal       — エクスポートプレビュー
├── DeckModal          — PowerPointのデザインの選択
├── LogPanel           — これまでの相談
├── SettingsModal      — API キー・ログ設定
├── AppHelpModal       — 機能ツアー
└── SupportWidget      — FAQ + AI チャットサイドバー
```

## データフロー

```
[ユーザー入力]
     │
     ▼
ProjectForm (useBrainstormForm)
     │ form, dep, sesLabel
     ▼
useAI.generate()
     │ buildPrompt() → system/user メッセージ構築
     │ HR キーワード検出 → ドメインコンテキスト注入
     ▼
┌─ OpenAI モード ─────────────────────┐
│ OpenAI API (/api/openai プロキシ)    │
│   Free: 環境変数 API キー            │
│   Pro: ユーザー API キー             │
├─ ローカルLLM モード ────────────────┤
│ Ollama / LM Studio (localhost)      │
│   ブラウザから直接接続（プロキシ不要）│
│   全機能プロモード相当               │
└─────────────────────────────────────┘
     │
     ▼
parseAIJson() → AIResults
     │
     ├──→ ResultsPane で表示
     ├──→ useLogs.saveLog() → localStorage 永続化
     └──→ buildReportMd/Csv/Pdf/Pptx → エクスポート
```

## Hook 構成

| Hook | ファイル | 責務 |
|------|---------|------|
| `useAI` | `src/hooks/useAI.ts` | AI 生成・リファイン・深掘り・ドリルダウン・モード別プロンプト |
| `useBrainstormForm` | `src/hooks/useBrainstormForm.ts` | フォーム状態・モード管理・サジェスション・シードデータ |
| `useLogs` | `src/hooks/useLogs.ts` | セッション履歴の CRUD + localStorage |
| `useTheme` | `src/hooks/useTheme.ts` | ダーク/ライトモード切替 |
| `usePanelResize` | `src/hooks/usePanelResize.ts` | スプリットパネル比率管理 |

## LLM プロバイダー構成

3つのプロバイダーをサポート。`LLMProvider` 型で切替。

| プロバイダー | 接続先 | 認証 | モード |
|-------------|--------|------|--------|
| `openai` | `/api/openai` プロキシ or OpenAI直接 | API キー | Free / Pro |
| `ollama` | `http://localhost:11434` | 不要 | Pro相当 |
| `lmstudio` | `http://localhost:1234` | 不要 | Pro相当 |

ローカルLLM（Ollama / LM Studio）は OpenAI互換API（`/v1/chat/completions`）を使用。
ブラウザから直接 localhost に接続し、プロキシ不要。`response_format`（JSON mode）は送信しない。

### OpenAI API プロキシ

#### 開発環境（Vite dev server）

`vite.config.ts` の proxy 設定:
- `/api/openai` → `https://api.openai.com`
- Free モード: `OPENAI_API_KEY` 環境変数をプロキシ内で付与
- Pro モード: クライアントから `x-api-key` ヘッダーで送信

#### 本番環境（Vercel）

`api/openai/[[...path]].ts` の Serverless Function:
- Edge runtime でプロキシ
- 環境変数から API キーを注入

## 永続化

| キー | 保存先 | 内容 |
|------|-------|------|
| `ai-brainstorm-logs` | localStorage | LogEntry[]（最大200件） |
| `ai-brainstorm-settings` | localStorage | logMode, autoSave |
| `userApiKey` | localStorage | OpenAI API キー（Pro モード） |
| `ai-brainstorm-provider` | localStorage | LLMプロバイダー（openai/ollama/lmstudio） |
| `ai-brainstorm-endpoint` | localStorage | ローカルLLMエンドポイントURL |
| `ai-brainstorm-local-model` | localStorage | ローカルLLMモデルID |
| `theme` | localStorage | ダーク/ライト設定 |
| `ai-brainstorm-mode` | localStorage | BrainstormMode（sales/marketer/strategy/player/designer） |
| `ai-brainstorm-deck-design` | localStorage | 前回選んだPowerPointのデザイン |
| `ai-brainstorm-industry` | localStorage | 選んだ業種 |
| `ai-brainstorm-visited` | localStorage | 画面の案内を見たかどうか（自動では開かない） |

## ディレクトリ構造

```
src/
├── components/
│   ├── form/          — 入力フォーム系
│   ├── layout/        — レイアウト（HeaderBar, ResultsPane）
│   ├── results/       — 結果表示（ResultCard, FeasibilityBar, RichText）
│   ├── modals/        — モーダル（Settings, Log, Preview, Help）
│   └── support/       — サポートウィジェット
├── hooks/             — カスタム Hooks
├── constants/         — 定数・プロンプト・モデル定義・テーマ・ドメインコンテキスト・モックデータ
├── types/             — TypeScript 型定義
└── utils/             — ユーティリティ（JSON パース、レポート生成、フォーマッタ）
```

## 制約

- SPA のみ（ルーティングなし）
- 状態管理ライブラリ不使用（React hooks + localStorage）
- サーバーサイドレンダリング不要（SEO 不要のツール）
- localStorage 容量制限（5-10MB、ログ200件上限で管理）

## 共用APIキーの制限

`/api/openai` は公開URLなので、Freeモードの内容は `api/_limits.ts` で組み直してから送る。

| 項目 | 制限 |
|---|---|
| モデル | `gpt-6-luna` のみ |
| 出力 | 24,000トークンまで |
| 入力 | 16メッセージ、合計120,000文字まで |
| 送る項目 | `model` `messages` `max_completion_tokens` `response_format`(JSON)のみ |

回数は `api/_rateLimit.ts` で数え、日本時間の0時に戻る。

| 数える単位 | 上限 | 変更する環境変数 |
|---|---|---|
| 1人ごと（IPアドレス。IPv6は /64） | 50回/日 | `RATE_LIMIT_PERSON` |
| 全員の合計 | 300回/日 | `RATE_LIMIT_GLOBAL` |

- 保存先: `UPSTASH_REDIS_REST_URL` と `UPSTASH_REDIS_REST_TOKEN`（または `KV_REST_API_URL` と `KV_REST_API_TOKEN`）があれば、全サーバー共通で数える。IPアドレスは元に戻せない値にして保存し、0時に消える
- 未設定、または接続できないとき: サーバーのメモリで数え、警告をログに残す。サーバーごとの回数になるため、正確な上限ではない
- 上限に達したとき: 429と `code`（`person_limit` / `global_limit`）を返す。画面は理由と戻る時刻を出す
- 検知: 上限到達と、合計の80%到達を `[rate-limit]` で始まるログに残す。IPアドレスは書かない

ユーザー自身のAPIキーを使う場合は、内容も回数も制限しない。

## 利用回数の計測

`src/utils/usage.ts` が Vercel Web Analytics へ段階名だけを送る（`/step/sample` `/step/result` `/step/export` など）。
入力内容、結果、プロジェクト名は送らない。別の日に再び使ったかどうかは、ブラウザ内の最終利用日で判定する。
