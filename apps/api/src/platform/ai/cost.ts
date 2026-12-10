export interface TokenPrices {
  inputPerMillion: number;
  outputPerMillion: number;
}

/** USD cost of one call, rounded to 6 decimals (the DB column precision). */
export function tokenCostUsd(
  tokens: { inputTokens: number; outputTokens: number },
  prices: TokenPrices,
): number {
  const raw =
    (tokens.inputTokens * prices.inputPerMillion + tokens.outputTokens * prices.outputPerMillion) /
    1_000_000;
  return Math.round(raw * 1_000_000) / 1_000_000;
}

/** Maps a provider HTTP status to how the pipeline should treat the failure. */
export function classifyStatus(
  status: number | undefined,
): 'rate_limited' | 'unavailable' | 'bad_request' | 'unknown' {
  if (status === 429) return 'rate_limited';
  if (status !== undefined && status >= 500) return 'unavailable';
  if (status !== undefined && status >= 400) return 'bad_request';
  return 'unknown';
}
