import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { uuidv7 } from './ids';

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

describe('uuidv7', () => {
  it('has the v7 layout', () => {
    assert.match(uuidv7(), UUID_V7);
  });

  it('encodes the timestamp in the first 48 bits', () => {
    const ms = Date.UTC(2026, 11, 10, 12, 0, 0);
    const id = uuidv7(ms);
    assert.equal(parseInt(id.replaceAll('-', '').slice(0, 12), 16), ms);
  });

  it('sorts by creation order, also within one millisecond', () => {
    const ms = Date.now();
    const ids = Array.from({ length: 200 }, () => uuidv7(ms));
    assert.deepEqual([...ids].sort(), ids);
    assert.equal(new Set(ids).size, ids.length);
  });
});
