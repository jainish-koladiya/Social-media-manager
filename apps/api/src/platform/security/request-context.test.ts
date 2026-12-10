import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hasRole } from './request-context';

describe('hasRole', () => {
  it('ranks owner > admin > editor > viewer', () => {
    assert.equal(hasRole('owner', 'admin'), true);
    assert.equal(hasRole('editor', 'editor'), true);
    assert.equal(hasRole('viewer', 'editor'), false);
    assert.equal(hasRole('admin', 'owner'), false);
  });
});
