import type { AspectRatio, Platform } from './platforms';

/**
 * Platform rules drive three things: the writer prompt, the deterministic
 * review checks and the preview cards. Platforms change these often, so they
 * live in this one file. Review it every quarter and bump RULES_VERSION.
 *
 * Values marked (doc) are taken from the platform's developer docs; the rest
 * are widely used display limits observed in the apps and are approximate.
 */
export const RULES_VERSION = '2026-12-10';

export type CountingMode = 'codepoints' | 'x-weighted';

export interface PlatformRules {
  id: Platform;
  label: string;
  /** Hard limit on the post body. */
  maxChars: number;
  /** Characters shown in the feed before "see more" (approximate). */
  visibleChars: number;
  counting: CountingMode;
  hashtags: {
    /** Recommended range for reach without looking spammy. */
    recommended: [min: number, max: number];
    /** Hard limit; `0` means hashtags are not used on this platform. */
    hardMax: number;
  };
  links: {
    clickable: boolean;
    max: number | null;
  };
  title: { required: boolean; maxChars: number } | null;
  image: {
    required: boolean;
    ratios: AspectRatio[];
    preferred: AspectRatio;
    formats: Array<'jpeg' | 'png' | 'webp' | 'gif'>;
  };
  /** One-line style guidance fed to the writer prompt. */
  styleGuide: string;
}

export const PLATFORM_RULES: Record<Platform, PlatformRules> = {
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn',
    maxChars: 3000,
    visibleChars: 210,
    counting: 'codepoints',
    hashtags: { recommended: [0, 3], hardMax: 30 },
    links: { clickable: true, max: null },
    title: null,
    image: {
      required: false,
      ratios: ['1:1', '4:5', '1.91:1'],
      preferred: '1:1',
      formats: ['jpeg', 'png', 'gif'],
    },
    styleGuide:
      'Professional, first person. Strong one-line hook, short paragraphs, one clear takeaway, optional question to invite comments.',
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    maxChars: 2200,
    visibleChars: 125,
    counting: 'codepoints',
    hashtags: { recommended: [3, 5], hardMax: 30 },
    links: { clickable: false, max: null },
    title: null,
    image: {
      required: true,
      ratios: ['1:1', '4:5', '1.91:1'],
      preferred: '4:5',
      // (doc) The Content Publishing API accepts JPEG images only.
      formats: ['jpeg'],
    },
    styleGuide:
      'Visual-first caption. Hook in the first line, conversational, emoji in moderation, hashtags at the end. Links are not clickable, so say "link in bio".',
  },
  x: {
    id: 'x',
    label: 'X',
    maxChars: 280,
    visibleChars: 280,
    counting: 'x-weighted',
    hashtags: { recommended: [0, 2], hardMax: 10 },
    links: { clickable: true, max: null },
    title: null,
    image: {
      required: false,
      ratios: ['16:9', '1:1', '4:5'],
      preferred: '16:9',
      formats: ['jpeg', 'png', 'gif', 'webp'],
    },
    styleGuide:
      'Punchy and specific. One idea, no filler, at most two hashtags. A link counts as 23 characters.',
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    maxChars: 63206,
    visibleChars: 250,
    counting: 'codepoints',
    hashtags: { recommended: [0, 3], hardMax: 30 },
    links: { clickable: true, max: null },
    title: null,
    image: {
      required: false,
      ratios: ['1:1', '4:5', '1.91:1'],
      preferred: '4:5',
      formats: ['jpeg', 'png', 'gif'],
    },
    styleGuide:
      'Friendly and community-minded. Two to four short paragraphs, a clear call to action, few or no hashtags.',
  },
  threads: {
    id: 'threads',
    label: 'Threads',
    // (doc) 500 characters and at most 5 links per post.
    maxChars: 500,
    visibleChars: 500,
    counting: 'codepoints',
    // Threads supports a single topic tag per post.
    hashtags: { recommended: [0, 1], hardMax: 1 },
    links: { clickable: true, max: 5 },
    title: null,
    image: {
      required: false,
      ratios: ['1:1', '4:5', '16:9'],
      preferred: '4:5',
      formats: ['jpeg', 'png'],
    },
    styleGuide:
      'Casual and conversational, like talking to a friend. Short, opinionated, ends with a question or a light take.',
  },
  reddit: {
    id: 'reddit',
    label: 'Reddit',
    maxChars: 40000,
    visibleChars: 400,
    counting: 'codepoints',
    hashtags: { recommended: [0, 0], hardMax: 0 },
    links: { clickable: true, max: null },
    title: { required: true, maxChars: 300 },
    image: {
      required: false,
      ratios: ['16:9', '4:3', '1:1'],
      preferred: '16:9',
      formats: ['jpeg', 'png', 'gif'],
    },
    styleGuide:
      'Write for the community, not as an ad. Descriptive title, genuine value or a question in the body, no hashtags, no marketing language. Disclose affiliation.',
  },
};

export function getRules(platform: Platform): PlatformRules {
  return PLATFORM_RULES[platform];
}
