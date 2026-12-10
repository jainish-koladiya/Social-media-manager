import type { PostBody, PostReview } from '@acs/contracts';
import { type Issue, type Platform, validatePost } from '@acs/platform-rules';

/** Score used when no AI score is available (rule checks only). */
export const BASELINE_SCORE = 80;
const ERROR_PENALTY = 25;
const WARNING_PENALTY = 5;

export function ruleIssues(platform: Platform, body: PostBody): Issue[] {
  return validatePost(platform, { text: body.text, title: body.title }).issues;
}

/**
 * The AI judges quality; the rules judge correctness. Hard rule failures
 * pull the score down whatever the AI thought.
 */
export function combineScore(aiScore: number | null, issues: Issue[]): number {
  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;
  const score = (aiScore ?? BASELINE_SCORE) - errors * ERROR_PENALTY - warnings * WARNING_PENALTY;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function buildReview(
  platform: Platform,
  body: PostBody,
  ai: { score: number; suggestions: string[] } | null,
): PostReview {
  const issues = ruleIssues(platform, body);
  return {
    score: combineScore(ai?.score ?? null, issues),
    issues: issues.map(({ code, severity, message }) => ({ code, severity, message })),
    suggestions: (ai?.suggestions ?? []).slice(0, 3),
  };
}
