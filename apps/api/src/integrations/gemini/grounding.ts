export interface GroundingChunk {
  uri?: string | null;
  title?: string | null;
}

export interface GroundingSupport {
  text: string;
  chunkIndexes: number[];
}

export interface MappedSources {
  sources: Array<{ url: string; title: string; publisher: string | null }>;
  /** For each fact, indexes into `sources`. */
  factSources: number[][];
}

const MIN_SUPPORT_LENGTH = 12;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/gu, ' ')
    .replace(/^[\s\-*•.,;:]+|[\s.,;:]+$/gu, '');
}

/**
 * Gemini returns grounding "supports": text segments of its answer and the
 * search chunks backing each one. We asked for one fact per line, so a fact
 * is backed by every support whose segment overlaps it. Chunks without a
 * URL are dropped and indexes are remapped.
 */
export function mapGrounding(
  facts: string[],
  chunks: GroundingChunk[],
  supports: GroundingSupport[],
): MappedSources {
  const sources: MappedSources['sources'] = [];
  const remap = new Map<number, number>();
  chunks.forEach((chunk, index) => {
    if (!chunk.uri) return;
    remap.set(index, sources.length);
    const title = chunk.title?.trim() || new URL(chunk.uri).hostname;
    sources.push({ url: chunk.uri, title, publisher: chunk.title?.trim() || null });
  });

  const normalizedSupports = supports
    .map((support) => ({ text: normalize(support.text), chunkIndexes: support.chunkIndexes }))
    .filter((support) => support.text.length >= MIN_SUPPORT_LENGTH);

  const factSources = facts.map((fact) => {
    const normalizedFact = normalize(fact);
    const indexes = new Set<number>();
    for (const support of normalizedSupports) {
      if (normalizedFact.includes(support.text) || support.text.includes(normalizedFact)) {
        for (const chunkIndex of support.chunkIndexes) {
          const mapped = remap.get(chunkIndex);
          if (mapped !== undefined) indexes.add(mapped);
        }
      }
    }
    return [...indexes].sort((a, b) => a - b);
  });

  return { sources, factSources };
}
