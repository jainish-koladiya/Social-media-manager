import { Global, Module } from '@nestjs/common';

import {
  AiProviderError,
  FALLBACK_SEARCH,
  type SearchInput,
  type SearchPort,
  type SearchResult,
  classifyStatus,
} from '../../platform/ai';
import { APP_CONFIG, type AppConfig } from '../../platform/config';

const TAVILY_URL = 'https://api.tavily.com/search';
const MAX_RESULTS = 6;
const MAX_FACT_LENGTH = 280;

interface TavilyResponse {
  answer?: string | null;
  results?: Array<{ title?: string; url?: string; content?: string }>;
}

/** First sentence(s) of a snippet, capped, as one fact. */
function toFact(content: string): string {
  const clean = content.replace(/\s+/gu, ' ').trim();
  if (clean.length <= MAX_FACT_LENGTH) return clean;
  const cut = clean.slice(0, MAX_FACT_LENGTH);
  const sentenceEnd = cut.lastIndexOf('. ');
  return sentenceEnd > 80 ? cut.slice(0, sentenceEnd + 1) : `${cut.trimEnd()}…`;
}

class TavilySearch implements SearchPort {
  readonly name = 'tavily';
  readonly available = true;

  constructor(
    private readonly apiKey: string,
    private readonly pricePerSearch: number,
  ) {}

  async search(input: SearchInput): Promise<SearchResult> {
    const started = Date.now();
    const query = input.audience ? `${input.topic} (for ${input.audience})` : input.topic;
    let response: Response;
    try {
      response = await fetch(TAVILY_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: query.slice(0, 400),
          search_depth: 'basic',
          max_results: MAX_RESULTS,
          include_answer: true,
        }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (error) {
      throw new AiProviderError('unavailable', 'Tavily request failed.', 'tavily', {
        cause: error,
      });
    }
    if (!response.ok) {
      throw new AiProviderError(
        classifyStatus(response.status),
        `Tavily responded ${response.status}.`,
        'tavily',
      );
    }

    const body = (await response.json()) as TavilyResponse;
    const results = (body.results ?? []).filter((result) => result.url && result.content);
    return {
      provider: this.name,
      summary: body.answer?.trim() ?? '',
      sources: results.map((result) => ({
        url: result.url as string,
        title: result.title?.trim() || new URL(result.url as string).hostname,
        publisher: new URL(result.url as string).hostname,
      })),
      facts: results.map((result, index) => ({
        text: toFact(result.content as string),
        sourceIndexes: [index],
      })),
      usage: [
        {
          provider: 'tavily',
          model: 'search-basic',
          inputTokens: 0,
          outputTokens: 0,
          costUsd: this.pricePerSearch,
          latencyMs: Date.now() - started,
        },
      ],
    };
  }
}

@Global()
@Module({
  providers: [
    {
      provide: FALLBACK_SEARCH,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): SearchPort =>
        config.TAVILY_API_KEY
          ? new TavilySearch(config.TAVILY_API_KEY, config.TAVILY_PRICE_PER_SEARCH)
          : {
              name: 'tavily',
              available: false,
              search: () => {
                throw new AiProviderError('bad_request', 'TAVILY_API_KEY is not set.', 'tavily');
              },
            },
    },
  ],
  exports: [FALLBACK_SEARCH],
})
export class TavilyModule {}
