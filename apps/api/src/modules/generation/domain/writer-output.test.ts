import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getRules } from '@acs/platform-rules';

import {
  WriterOutputError,
  WriterOutputSchema,
  normalizeHashtags,
  toPostBodies,
} from './writer-output';

const SOURCE_A = '0193b9a0-0000-7000-8000-00000000000a';
const SOURCE_B = '0193b9a0-0000-7000-8000-00000000000b';

function output(posts: unknown[]) {
  return WriterOutputSchema.parse({ posts });
}

describe('normalizeHashtags', () => {
  it('strips #, invalid characters, duplicates and caps at the recommended max', () => {
    const tags = normalizeHashtags(
      ['#AI', 'ai', 'Future of Work', '#ml!', 'extra'],
      getRules('x'),
      'text',
    );
    assert.deepEqual(tags, ['AI', 'FutureofWork']);
  });

  it('skips tags already in the text and counts them against the cap', () => {
    const tags = normalizeHashtags(['growth', 'ai'], getRules('linkedin'), 'Post #AI #ML');
    assert.deepEqual(tags, ['growth']);
  });

  it('returns nothing for platforms without hashtags', () => {
    assert.deepEqual(normalizeHashtags(['ai'], getRules('reddit'), 'text'), []);
  });
});

describe('toPostBodies', () => {
  const facts = [
    { ref: 1, sourceIds: [SOURCE_A] },
    { ref: 2, sourceIds: [SOURCE_A, SOURCE_B] },
  ];

  it('builds one body per requested platform with sources and hashtags', () => {
    const bodies = toPostBodies(
      output([
        { platform: 'linkedin', text: 'Hook.\n\nBody.', hashtags: ['AI'], sourceRefs: [1, 2, 9] },
        { platform: 'threads', text: 'Casual take', hashtags: ['ai', 'startups'] },
      ]),
      ['linkedin', 'threads'],
      facts,
    );
    const linkedin = bodies.get('linkedin');
    assert.equal(linkedin?.text, 'Hook.\n\nBody.\n\n#AI');
    assert.deepEqual(linkedin?.sourceIds, [SOURCE_A, SOURCE_B]);
    assert.equal(linkedin?.title, null);
    assert.equal(bodies.get('threads')?.text, 'Casual take\n\n#ai');
  });

  it('keeps Reddit titles, cleans the subreddit and drops image prompts', () => {
    const bodies = toPostBodies(
      output([
        {
          platform: 'reddit',
          text: 'Body',
          title: 'Question for founders',
          subreddit: 'r/startups',
          imagePrompt: 'a chart',
          hashtags: ['nope'],
        },
      ]),
      ['reddit'],
      facts,
    );
    assert.deepEqual(bodies.get('reddit'), {
      text: 'Body',
      title: 'Question for founders',
      subreddit: 'startups',
      imagePrompt: null,
      sourceIds: [],
    });
  });

  it('rejects an invalid subreddit name instead of guessing', () => {
    const bodies = toPostBodies(
      output([{ platform: 'reddit', text: 'Body', title: 't', subreddit: 'not a sub!' }]),
      ['reddit'],
      [],
    );
    assert.equal(bodies.get('reddit')?.subreddit, null);
  });

  it('fails when a requested platform is missing', () => {
    assert.throws(
      () => toPostBodies(output([{ platform: 'x', text: 'only x' }]), ['x', 'facebook'], []),
      WriterOutputError,
    );
  });
});
