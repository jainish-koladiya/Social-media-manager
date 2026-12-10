import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BASELINE_SCORE, buildReview, combineScore } from './scoring';

const body = (text: string, title: string | null = null) => ({
  text,
  title,
  subreddit: null,
  imagePrompt: null,
  sourceIds: [],
});

describe('combineScore', () => {
  it('uses the AI score when there are no issues', () => {
    assert.equal(combineScore(91, []), 91);
  });

  it('falls back to the baseline without an AI score', () => {
    assert.equal(combineScore(null, []), BASELINE_SCORE);
  });

  it('penalizes errors and warnings and clamps to 0-100', () => {
    const issues = [
      { code: 'TEXT_TOO_LONG', severity: 'error', message: '' },
      { code: 'HOOK_CUT_OFF', severity: 'warning', message: '' },
    ] as const;
    assert.equal(combineScore(90, [...issues]), 60);
    assert.equal(combineScore(10, [...issues, ...issues]), 0);
  });
});

describe('buildReview', () => {
  it('reports rule issues for an over-long X post and caps suggestions at 3', () => {
    const review = buildReview('x', body('a'.repeat(300)), {
      score: 88,
      suggestions: ['one', 'two', 'three', 'four'],
    });
    assert.equal(review.score, 63);
    assert.deepEqual(
      review.issues.map((issue) => issue.code),
      ['TEXT_TOO_LONG'],
    );
    assert.equal(review.suggestions.length, 3);
  });

  it('flags a missing Reddit title', () => {
    const review = buildReview('reddit', body('Body'), null);
    assert.ok(review.issues.some((issue) => issue.code === 'TITLE_REQUIRED'));
  });
});
