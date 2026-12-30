import { AIResults, FeasibilityScore, FirstStep } from '../types';

/**
 * AIレスポンスからJSONを抽出・修復してパースする。
 * コードフェンス付き、途中切れ、末尾ゴミ等に対応。
 */
export function parseAIJson(raw: string): AIResults {
  let text = raw
    .replace(/```json\n?/g, '')
    .replace(/```\n?/g, '')
    .trim();
  const start = text.indexOf('{');
  if (start === -1) throw new Error('AIの回答を処理できませんでした。もう一度お試しください。');
  text = text.slice(start);

  // 素直にパース
  const parsed = tryParse(text) ?? tryParseTruncated(text) ?? tryRepairTruncated(text);

  if (!parsed) throw new Error('AIの回答を処理できませんでした。もう一度お試しください。');

  return validateStructure(parsed);
}

function tryParse(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function tryParseTruncated(text: string): unknown | null {
  const end = text.lastIndexOf('}');
  if (end <= 0) return null;
  const truncated = text.slice(0, end + 1);
  // そのままパース
  const r1 = tryParse(truncated);
  if (r1) return r1;
  // ]} で閉じてみる
  const r2 = tryParse(truncated + ']}');
  if (r2) return r2;
  // } で閉じてみる
  const r3 = tryParse(truncated + '}');
  if (r3) return r3;
  return null;
}

function tryRepairTruncated(text: string): unknown | null {
  let depth = 0;
  let lastDepth1Close = -1;
  let inStr = false;
  let esc = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === '\\' && inStr) {
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;
    if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') {
      depth--;
      if (depth === 1) lastDepth1Close = i;
    }
  }

  if (lastDepth1Close > 0) {
    try {
      return JSON.parse(text.slice(0, lastDepth1Close + 1) + ']}');
    } catch {}
  }
  return null;
}

/** 4つの数字がそろわないときは undefined。仮の点数で埋めると、AIの評価に見えてしまう */
function parseFeasibility(raw: unknown): FeasibilityScore | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const obj = raw as Record<string, unknown>;
  const score = (v: unknown): number =>
    typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')
      ? Math.max(0, Math.min(100, Math.round(Number(v))))
      : NaN;
  const f = {
    total: score(obj.total),
    resource: score(obj.resource),
    techDifficulty: score(obj.techDifficulty),
    orgAcceptance: score(obj.orgAcceptance),
  };
  return Object.values(f).some(Number.isNaN) ? undefined : f;
}

/** 存在しない案を指しているときは捨てる（画面側で選び直す） */
function parseFirstStep(raw: unknown, ideaCount: number): FirstStep | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const { ideaIndex, reason, action } = raw as Record<string, unknown>;
  const index = Number(ideaIndex);
  if (!Number.isInteger(index) || index < 0 || index >= ideaCount) return undefined;
  if (typeof action !== 'string' || !action.trim()) return undefined;
  return { ideaIndex: index, reason: typeof reason === 'string' ? reason : '', action };
}

/**
 * パース結果が AIResults の最低限の構造を持つことを検証する。
 * 足りないフィールドはデフォルト値で補完。
 */
function validateStructure(data: unknown): AIResults {
  if (typeof data !== 'object' || data === null) {
    throw new Error('AIの回答を処理できませんでした。もう一度お試しください。');
  }

  const obj = data as Record<string, unknown>;

  const understanding = typeof obj.understanding === 'string' ? obj.understanding : '';

  const ideas = Array.isArray(obj.ideas)
    ? obj.ideas.map((item: unknown) => {
        if (typeof item !== 'object' || item === null) {
          return {
            title: '(不明)',
            description: '',
            priority: 'Medium' as const,
            effort: 'Medium' as const,
            impact: 'Medium' as const,
          };
        }
        const idea = item as Record<string, unknown>;
        return {
          title: typeof idea.title === 'string' ? idea.title : '(不明)',
          description: typeof idea.description === 'string' ? idea.description : '',
          priority: (['High', 'Medium', 'Low'].includes(idea.priority as string)
            ? idea.priority
            : 'Medium') as 'High' | 'Medium' | 'Low',
          effort: (['High', 'Medium', 'Low'].includes(idea.effort as string)
            ? idea.effort
            : 'Medium') as 'High' | 'Medium' | 'Low',
          impact: (['High', 'Medium', 'Low'].includes(idea.impact as string)
            ? idea.impact
            : 'Medium') as 'High' | 'Medium' | 'Low',
          feasibility: parseFeasibility(idea.feasibility),
        };
      })
    : [];

  return {
    understanding,
    ideas,
    suggestions: Array.isArray(obj.suggestions)
      ? obj.suggestions.filter((s): s is string => typeof s === 'string')
      : undefined,
    keyIssue: typeof obj.keyIssue === 'string' ? obj.keyIssue : undefined,
    funnelStage: typeof obj.funnelStage === 'string' ? obj.funnelStage : undefined,
    firstStep: parseFirstStep(obj.firstStep, ideas.length),
  };
}

/**
 * AI応答からMarkdownテキストを抽出する。
 * - コードフェンス除去
 * - JSON wrapper `{"markdown": "..."}` / `{"content": "..."}` からテキスト抽出
 * - リテラル `\n` → 実際の改行に変換
 * - JSONでなければそのまま返す
 */
export function extractMarkdown(raw: string): string {
  let text = raw.trim();
  // コードフェンス除去
  text = text
    .replace(/^```(?:json|markdown)?\n?/gm, '')
    .replace(/```$/gm, '')
    .trim();
  // JSON wrapper 検出
  if (text.startsWith('{')) {
    try {
      const obj = JSON.parse(text);
      if (typeof obj === 'object' && obj !== null) {
        const md = obj.markdown || obj.content || obj.answer || obj.text;
        if (typeof md === 'string') {
          text = md;
        } else if (Array.isArray(obj.questions)) {
          // {"questions": [{id, markdown: "..."}]} 形式のフォールバック
          const parts = obj.questions
            .map((q: Record<string, unknown>) =>
              typeof q.markdown === 'string'
                ? q.markdown
                : typeof q.content === 'string'
                  ? q.content
                  : typeof q.text === 'string'
                    ? q.text
                    : '',
            )
            .filter(Boolean);
          if (parts.length > 0) text = parts.join('\n\n---\n\n');
        }
      }
    } catch {
      // JSONパース失敗 → そのまま使う
    }
  }
  // リテラル \n → 実改行（JSON.parse 済みなら不要だが安全策）
  if (text.includes('\\n')) {
    text = text.replace(/\\n/g, '\n');
  }
  return text.trim();
}
