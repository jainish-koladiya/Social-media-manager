import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mapGrounding } from './grounding';

describe('mapGrounding', () => {
  const chunks = [
    { uri: 'https://a.example/x', title: 'a.example' },
    { uri: null, title: 'no url' },
    { uri: 'https://b.example/y', title: '' },
  ];

  it('drops chunks without a URL and remaps indexes', () => {
    const result = mapGrounding([], chunks, []);
    assert.deepEqual(
      result.sources.map((s) => s.url),
      ['https://a.example/x', 'https://b.example/y'],
    );
    assert.equal(result.sources[1]?.title, 'b.example');
    assert.equal(result.sources[1]?.publisher, null);
  });

  it('links each fact to the chunks behind overlapping supports', () => {
    const facts = [
      'AI agents resolved 40% of support tickets in 2026.',
      'Retailers expanded pilots across Europe.',
      'Unsupported claim with no grounding at all.',
    ];
    const supports = [
      { text: 'AI agents resolved 40% of support tickets', chunkIndexes: [0, 2] },
      { text: '- Retailers expanded pilots across Europe.', chunkIndexes: [2] },
      { text: 'short', chunkIndexes: [0] },
      { text: 'segment pointing at the url-less chunk only', chunkIndexes: [1] },
    ];
    const result = mapGrounding(facts, chunks, supports);
    assert.deepEqual(result.factSources, [[0, 1], [1], []]);
  });
});
