import type { PostBody } from '@acs/contracts';
import {
  PLATFORMS,
  type Platform,
  type PlatformRules,
  extractHashtags,
  getRules,
} from '@acs/platform-rules';
import { z } from 'zod';

/** What the writer model must return (see @acs/prompts buildWriterPrompt). */
export const WriterOutputSchema = z.object({
  posts: z
    .array(
      z.object({
        platform: z.enum(PLATFORMS),
        text: z.string().min(1).max(65_000),
        hashtags: z.array(z.string().max(100)).max(40).default([]),
        title: z.string().max(1000).nullable().default(null),
        subreddit: z.string().max(100).nullable().default(null),
        imagePrompt: z.string().max(1000).nullable().default(null),
        sourceRefs: z.array(z.number().int().positive()).max(20).default([]),
      }),
    )
    .min(1)
    .max(PLATFORMS.length * 2),
});
export type WriterOutput = z.infer<typeof WriterOutputSchema>;

/** The model returned something structurally valid but unusable. Not retryable. */
export class WriterOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WriterOutputError';
  }
}

export interface FactRef {
  ref: number;
  sourceIds: string[];
}

const TAG_CHARS = /[^\p{L}\p{M}\p{N}_]/gu;
const SUBREDDIT = /^[A-Za-z0-9_]{2,21}$/u;

/**
 * Cleans model hashtags: strips "#" and invalid characters, drops
 * duplicates and tags already in the text, and caps the count at the
 * platform's recommended maximum. Returns [] where hashtags are not used.
 */
export function normalizeHashtags(tags: string[], rules: PlatformRules, text: string): string[] {
  if (rules.hashtags.hardMax === 0) return [];
  const inText = new Set(extractHashtags(text).map((tag) => tag.toLowerCase()));
  const result: string[] = [];
  const seen = new Set<string>();
  for (const raw of tags) {
    const tag = raw.replace(/^#+/u, '').replace(TAG_CHARS, '');
    const key = tag.toLowerCase();
    if (!tag || seen.has(key) || inText.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }
  const allowed = Math.max(
    0,
    Math.min(rules.hashtags.recommended[1], rules.hashtags.hardMax) - inText.size,
  );
  return result.slice(0, allowed);
}

function cleanSubreddit(value: string | null): string | null {
  if (!value) return null;
  const name = value.trim().replace(/^\/?r\//iu, '');
  return SUBREDDIT.test(name) ? name : null;
}

/** Turns validated writer output into one PostBody per requested platform. */
export function toPostBodies(
  output: WriterOutput,
  platforms: Platform[],
  facts: FactRef[],
): Map<Platform, PostBody> {
  const sourcesByRef = new Map(facts.map((fact) => [fact.ref, fact.sourceIds]));
  const bodies = new Map<Platform, PostBody>();

  for (const platform of platforms) {
    const post = output.posts.find((candidate) => candidate.platform === platform);
    if (!post) throw new WriterOutputError(`The writer returned no post for ${platform}.`);

    const rules = getRules(platform);
    const baseText = post.text.trim();
    if (!baseText) throw new WriterOutputError(`The ${platform} post is empty.`);

    const hashtags = normalizeHashtags(post.hashtags, rules, baseText);
    const text =
      hashtags.length > 0
        ? `${baseText}\n\n${hashtags.map((tag) => `#${tag}`).join(' ')}`
        : baseText;

    const sourceIds = new Set<string>();
    for (const ref of post.sourceRefs) {
      for (const id of sourcesByRef.get(ref) ?? []) sourceIds.add(id);
    }

    bodies.set(platform, {
      text,
      title: rules.title ? (post.title?.trim().slice(0, rules.title.maxChars) ?? null) : null,
      subreddit: platform === 'reddit' ? cleanSubreddit(post.subreddit) : null,
      imagePrompt: platform === 'reddit' ? null : post.imagePrompt?.trim() || null,
      sourceIds: [...sourceIds],
    });
  }
  return bodies;
}
