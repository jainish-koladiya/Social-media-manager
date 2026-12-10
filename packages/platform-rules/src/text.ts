import type { CountingMode } from './rules';

const URL_PATTERN = /\bhttps?:\/\/[^\s<>"']+/giu;
// \p{M} keeps combining marks, so Indic hashtags (e.g. #नमस्ते) stay whole.
const HASHTAG_PATTERN = /(?:^|\s)#([\p{L}\p{M}\p{N}_]+)/gu;

/** X shortens every link to a 23-character t.co URL. */
export const X_LINK_LENGTH = 23;

/**
 * Code-point ranges X counts with weight 1; everything else (most emoji,
 * CJK) counts as 2. Mirrors the twitter-text v3 configuration.
 */
const X_WEIGHT_ONE_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0, 4351],
  [8192, 8205],
  [8208, 8223],
  [8242, 8247],
];

function xWeight(codePoint: number): number {
  for (const [start, end] of X_WEIGHT_ONE_RANGES) {
    if (codePoint >= start && codePoint <= end) return 1;
  }
  return 2;
}

export function extractLinks(text: string): string[] {
  return text.match(URL_PATTERN) ?? [];
}

export function extractHashtags(text: string): string[] {
  return Array.from(text.matchAll(HASHTAG_PATTERN), (match) => match[1] ?? '').filter(Boolean);
}

/** Length as the platform counts it. */
export function countChars(text: string, mode: CountingMode): number {
  if (mode === 'codepoints') return Array.from(text).length;

  let total = 0;
  const withoutLinks = text.replace(URL_PATTERN, () => {
    total += X_LINK_LENGTH;
    return '';
  });
  for (const char of withoutLinks) {
    total += xWeight(char.codePointAt(0) ?? 0);
  }
  return total;
}

export interface Truncation {
  visible: string;
  isTruncated: boolean;
}

/**
 * Cuts text where the feed shows "see more". Breaks at the last whitespace
 * before the limit so words are not split, like the platforms do.
 */
export function truncateForFeed(text: string, visibleChars: number): Truncation {
  const chars = Array.from(text);
  if (chars.length <= visibleChars) return { visible: text, isTruncated: false };

  const head = chars.slice(0, visibleChars).join('');
  const lastSpace = head.search(/\s\S*$/u);
  const visible = (lastSpace > visibleChars * 0.6 ? head.slice(0, lastSpace) : head).trimEnd();
  return { visible, isTruncated: true };
}

/** The opening line: up to the first line break or sentence end. */
export function firstLine(text: string): string {
  const trimmed = text.trimStart();
  const lineEnd = trimmed.search(/\n/u);
  const line = lineEnd === -1 ? trimmed : trimmed.slice(0, lineEnd);
  const sentenceEnd = line.search(/[.!?](\s|$)/u);
  return sentenceEnd === -1 ? line : line.slice(0, sentenceEnd + 1);
}
