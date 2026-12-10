import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { groundingCounterKey, researchCacheKey } from './cache-key';

describe('researchCacheKey', () => {
  const day = new Date('2026-12-10T08:00:00Z');

  it('ignores case and whitespace differences', () => {
    assert.equal(
      researchCacheKey('AI  agents in Retail', '', day),
      researchCacheKey(' ai agents in retail ', '', day),
    );
  });

  it('changes with audience and day', () => {
    const base = researchCacheKey('topic', '', day);
    assert.notEqual(base, researchCacheKey('topic', 'CTOs', day));
    assert.notEqual(base, researchCacheKey('topic', '', new Date('2026-12-11T08:00:00Z')));
  });

  it('is 64 hex characters', () => {
    assert.match(researchCacheKey('t', '', day), /^[0-9a-f]{64}$/u);
  });
});

describe('groundingCounterKey', () => {
  it('is per UTC day', () => {
    assert.equal(
      groundingCounterKey(new Date('2026-12-10T23:59:00Z')),
      'grounding:count:2026-12-10',
    );
  });
});
