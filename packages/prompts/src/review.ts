import { type Platform, getRules } from '@acs/platform-rules';

import { PROMPT_VERSIONS, type Prompt, UNTRUSTED_RULE, untrusted } from './shared';

export interface ReviewPostInput {
  platform: Platform;
  text: string;
  title: string | null;
  /** Messages from the deterministic checks, so the model does not repeat them. */
  knownIssues: string[];
}

export function buildReviewPrompt(posts: ReviewPostInput[], brandVoice: string | null): Prompt {
  const system = [
    'You review social media posts before they are published.',
    'Score each post from 0 to 100 for how well it will perform on its platform: hook strength, clarity, native style, call to action, and fit with the brand voice.',
    'Give at most 3 short, concrete suggestions per post. Do not repeat the known issues listed.',
    UNTRUSTED_RULE,
  ].join('\n');

  const user = [
    brandVoice ? `Brand voice: ${untrusted(brandVoice, 500)}` : 'No brand voice given.',
    '',
    ...posts.map((post) =>
      [
        `### ${post.platform} (${getRules(post.platform).label})`,
        post.title ? `Title: ${untrusted(post.title, 300)}` : '',
        untrusted(post.text, 4000),
        post.knownIssues.length > 0 ? `Known issues: ${post.knownIssues.join(' | ')}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    ),
    '',
    'Return JSON: {"reviews": [{"platform", "score": integer 0-100, "suggestions": [string]}]}',
  ].join('\n');

  return { system, user, version: PROMPT_VERSIONS.review };
}
