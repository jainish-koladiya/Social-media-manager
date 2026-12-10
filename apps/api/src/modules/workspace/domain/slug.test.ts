import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { workspaceSlug } from './slug';

describe('workspaceSlug', () => {
  it('lowercases, strips accents and symbols', () => {
    assert.equal(workspaceSlug('Obsio Solutions!', 'abc123'), 'obsio-solutions-abc123');
    assert.equal(workspaceSlug('Café  Déjà vu', 'abc123'), 'cafe-deja-vu-abc123');
  });

  it('falls back when nothing usable remains', () => {
    assert.equal(workspaceSlug('मराठी', 'abc123'), 'workspace-abc123');
  });

  it('adds a random 6-character suffix by default', () => {
    assert.match(workspaceSlug('Team'), /^team-[0-9a-z]{6}$/u);
  });
});
