import { type Platform, getRules } from '@acs/platform-rules';

import { PROMPT_VERSIONS, type Prompt, UNTRUSTED_RULE, untrusted } from './shared';

export interface WriterFact {
  /** 1-based reference the model cites in `sourceRefs`. */
  ref: number;
  text: string;
  source?: string;
}

export interface WriterBrand {
  name: string;
  voice: string;
  audience: string;
  bannedPhrases: string[];
}

export interface WriterPromptInput {
  idea: string;
  tone: string;
  audience: string;
  platforms: Platform[];
  facts: WriterFact[];
  brand: WriterBrand | null;
}

function platformBrief(platform: Platform): string {
  const rules = getRules(platform);
  const [minTags, maxTags] = rules.hashtags.recommended;
  const parts = [
    `### ${platform} (${rules.label})`,
    `- Max ${rules.maxChars} characters${rules.counting === 'x-weighted' ? ' (links count as 23, emoji as 2)' : ''}.`,
    `- First ~${rules.visibleChars} characters show before "see more": the hook must fit.`,
    rules.hashtags.hardMax === 0
      ? '- No hashtags.'
      : `- ${minTags === maxTags ? minTags : `${minTags}-${maxTags}`} hashtags, put them in "hashtags", not in "text".`,
    rules.title ? `- Needs "title" (max ${rules.title.maxChars} characters).` : '',
    platform === 'reddit' ? '- Suggest a fitting "subreddit" (name only, no r/).' : '',
    `- Style: ${rules.styleGuide}`,
  ];
  return parts.filter(Boolean).join('\n');
}

export function buildWriterPrompt(input: WriterPromptInput): Prompt {
  const system = [
    'You are a senior social media editor. You turn one idea into native posts for several platforms.',
    'Each platform gets its own post written for how people use that platform. Never paste the same text everywhere.',
    'Use only the facts provided. Every number, date, name or claim must come from a fact, and you cite it in "sourceRefs" by its [n].',
    'If no facts are provided, write from general knowledge without specific statistics.',
    'Write in plain, human language. No clichés like "in today\'s fast-paced world", "game-changer" or "unlock".',
    UNTRUSTED_RULE,
  ].join('\n');

  const brand = input.brand
    ? [
        `Brand: ${untrusted(input.brand.name, 80)}`,
        input.brand.voice ? `Brand voice: ${untrusted(input.brand.voice, 500)}` : '',
        input.brand.audience ? `Brand audience: ${untrusted(input.brand.audience, 300)}` : '',
        input.brand.bannedPhrases.length > 0
          ? `Never use these phrases: ${input.brand.bannedPhrases.map((p) => JSON.stringify(p)).join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : 'No brand profile. Write as the person or company described in the idea.';

  const facts =
    input.facts.length > 0
      ? input.facts
          .map(
            (fact) =>
              `[${fact.ref}] ${untrusted(fact.text, 500)}${fact.source ? ` (source: ${fact.source})` : ''}`,
          )
          .join('\n')
      : 'No research facts. Do not use specific statistics.';

  const user = [
    'Idea:',
    untrusted(input.idea, 600),
    `Tone: ${input.tone}`,
    input.audience ? `Audience: ${untrusted(input.audience, 200)}` : '',
    '',
    brand,
    '',
    'Facts:',
    facts,
    '',
    'Platforms:',
    input.platforms.map(platformBrief).join('\n\n'),
    '',
    'Return JSON: {"posts": [{"platform", "text", "hashtags": [string without #], "title": string|null, "subreddit": string|null, "imagePrompt": string|null, "sourceRefs": [number]}]}',
    'Return exactly one post per platform listed. "imagePrompt" describes a poster image for this post in one sentence, or null for Reddit.',
  ]
    .filter((line) => line !== null)
    .join('\n');

  return { system, user, version: PROMPT_VERSIONS.writer };
}
