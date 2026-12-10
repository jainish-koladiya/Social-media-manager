import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { classifyStatus, tokenCostUsd } from './cost';

describe('tokenCostUsd', () => {
  it('prices input and output separately per million tokens', () => {
    const cost = tokenCostUsd(
      { inputTokens: 9_000, outputTokens: 5_000 },
      { inputPerMillion: 1.5, outputPerMillion: 7.5 },
    );
    assert.equal(cost, 0.051);
  });

  it('rounds to 6 decimals', () => {
    assert.equal(
      tokenCostUsd(
        { inputTokens: 1, outputTokens: 0 },
        { inputPerMillion: 0.3333333, outputPerMillion: 0 },
      ),
      0,
    );
  });
});

describe('classifyStatus', () => {
  it('maps statuses to retry behaviour', () => {
    assert.equal(classifyStatus(429), 'rate_limited');
    assert.equal(classifyStatus(503), 'unavailable');
    assert.equal(classifyStatus(400), 'bad_request');
    assert.equal(classifyStatus(undefined), 'unknown');
  });
});
