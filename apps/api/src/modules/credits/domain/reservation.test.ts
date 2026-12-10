import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { generationCost, transition } from './reservation';

describe('reservation transitions', () => {
  it('commits a hold without refund', () => {
    assert.deepEqual(transition('held', 'commit', 2), { next: 'committed', refund: 0 });
  });

  it('releases a hold with a full refund', () => {
    assert.deepEqual(transition('held', 'release', 2), { next: 'released', refund: 2 });
  });

  it('treats repeated actions as no-ops', () => {
    assert.equal(transition('committed', 'commit', 2), null);
    assert.equal(transition('released', 'release', 2), null);
  });

  it('refuses to refund committed credits or commit released ones', () => {
    assert.throws(() => transition('committed', 'release', 2));
    assert.throws(() => transition('released', 'commit', 2));
  });
});

describe('generationCost', () => {
  it('charges 2 credits with live research and 1 without', () => {
    assert.equal(generationCost({ researchEnabled: true }), 2);
    assert.equal(generationCost({ researchEnabled: false }), 1);
  });
});
