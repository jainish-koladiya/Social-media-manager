import type { ZodType, ZodTypeDef } from 'zod';

/** Which model tier to use. Adapters map tiers to concrete model ids. */
export type ModelTier = 'fast' | 'lite';

export interface LlmUsage {
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}

export interface JsonRequest<T> {
  tier: ModelTier;
  system: string;
  user: string;
  /** Output type T is the parsed (post-default) type; the input may differ. */
  schema: ZodType<T, ZodTypeDef, unknown>;
  maxOutputTokens: number;
  temperature?: number;
}

export interface JsonResult<T> {
  data: T;
  /** One entry per provider call (a repair retry adds a second). */
  usage: LlmUsage[];
}

/** Structured generation. Implementations validate with `schema` and retry once with a repair prompt. */
export interface LlmPort {
  generateJson<T>(request: JsonRequest<T>): Promise<JsonResult<T>>;
}

export interface SearchInput {
  topic: string;
  audience?: string;
  recencyDays?: number;
}

export interface SearchSource {
  url: string;
  title: string;
  publisher: string | null;
}

export interface SearchFact {
  text: string;
  /** Indexes into `sources`. */
  sourceIndexes: number[];
}

export interface SearchResult {
  provider: string;
  summary: string;
  facts: SearchFact[];
  sources: SearchSource[];
  usage: LlmUsage[];
}

export interface SearchPort {
  readonly name: string;
  readonly available: boolean;
  search(input: SearchInput): Promise<SearchResult>;
}

export type AiErrorKind =
  | 'rate_limited'
  | 'unavailable'
  | 'invalid_output'
  | 'bad_request'
  | 'unknown';

export class AiProviderError extends Error {
  constructor(
    readonly kind: AiErrorKind,
    message: string,
    readonly provider: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'AiProviderError';
  }

  /** Worth retrying later (queue backoff), as opposed to a permanent failure. */
  get retryable(): boolean {
    return this.kind === 'rate_limited' || this.kind === 'unavailable' || this.kind === 'unknown';
  }
}

export const LLM_PORT = Symbol('LLM_PORT');
/** Google Search grounding (primary research). */
export const PRIMARY_SEARCH = Symbol('PRIMARY_SEARCH');
/** Tavily (fallback when grounding is capped or down). */
export const FALLBACK_SEARCH = Symbol('FALLBACK_SEARCH');
