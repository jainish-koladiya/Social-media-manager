import { createHash } from 'node:crypto';

const VERSION = 'v1';

function normalize(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
}

/**
 * Same topic + audience on the same UTC day reuses research for 24 hours,
 * across workspaces (research is about public web facts, not tenant data).
 * 64 hex chars, matching research_results.cache_key.
 */
export function researchCacheKey(topic: string, audience: string, now: Date): string {
  const day = now.toISOString().slice(0, 10);
  return createHash('sha256')
    .update(`${VERSION}|${normalize(topic)}|${normalize(audience)}|${day}`)
    .digest('hex');
}

/** Redis key for the daily grounding counter. */
export function groundingCounterKey(now: Date): string {
  return `grounding:count:${now.toISOString().slice(0, 10)}`;
}
