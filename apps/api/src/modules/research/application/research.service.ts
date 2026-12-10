import type { Source } from '@acs/contracts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ResearchResult, ResearchSource } from '@prisma/client';
import type { Redis } from 'ioredis';
import { z } from 'zod';

import {
  AiProviderError,
  FALLBACK_SEARCH,
  PRIMARY_SEARCH,
  type SearchPort,
  type SearchResult,
} from '../../../platform/ai';
import { APP_CONFIG, type AppConfig } from '../../../platform/config';
import { PrismaService } from '../../../platform/database';
import { REDIS } from '../../../platform/redis';
import { UsageService } from '../../usage';
import { groundingCounterKey, researchCacheKey } from '../domain/cache-key';

const CACHE_TTL_SECONDS = 24 * 60 * 60;

export interface ResearchRequest {
  workspaceId: string;
  ideaId: string;
  runId: string;
  topic: string;
  audience: string;
}

export interface ResearchFact {
  /** 1-based, as cited by the writer in sourceRefs. */
  ref: number;
  text: string;
  sourceIds: string[];
  /** Host of the first source, shown to the writer as attribution. */
  sourceHost: string | null;
}

export interface ResearchOutcome {
  provider: string;
  summary: string;
  facts: ResearchFact[];
  sources: Source[];
}

const StoredFactsSchema = z.array(
  z.object({ ref: z.number(), text: z.string(), sourcePositions: z.array(z.number()) }),
);

type CachedResearch = Omit<SearchResult, 'usage'>;
type ResultWithSources = ResearchResult & { sources: ResearchSource[] };

@Injectable()
export class ResearchService {
  private readonly logger = new Logger(ResearchService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly usage: UsageService,
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Inject(PRIMARY_SEARCH) private readonly primary: SearchPort,
    @Inject(FALLBACK_SEARCH) private readonly fallback: SearchPort,
  ) {}

  /**
   * Research for one run. Idempotent per run (a retried job reuses the
   * stored result). Degrades to "no facts" rather than failing the run.
   */
  async researchForRun(request: ResearchRequest): Promise<ResearchOutcome> {
    const existing = await this.prisma.researchResult.findUnique({
      where: { runId: request.runId },
      include: { sources: { orderBy: { position: 'asc' } } },
    });
    if (existing) return toOutcome(existing);

    const now = new Date();
    const cacheKey = researchCacheKey(request.topic, request.audience, now);
    const result = (await this.fromCache(cacheKey)) ?? (await this.search(request, now));

    if (result.provider !== 'cache' && result.facts.length > 0) {
      await this.redis
        .set(`research:${cacheKey}`, JSON.stringify(result), 'EX', CACHE_TTL_SECONDS)
        .catch(() => undefined);
    }

    const stored = await this.prisma.researchResult.create({
      data: {
        workspaceId: request.workspaceId,
        ideaId: request.ideaId,
        runId: request.runId,
        provider: result.provider,
        summary: result.summary.slice(0, 2000),
        cacheKey,
        facts: result.facts.map((fact, index) => ({
          ref: index + 1,
          text: fact.text.slice(0, 600),
          sourcePositions: fact.sourceIndexes,
        })),
        sources: {
          create: result.sources.map((source, position) => ({
            workspaceId: request.workspaceId,
            position,
            url: source.url.slice(0, 2048),
            title: source.title.slice(0, 300),
            publisher: source.publisher?.slice(0, 120) ?? null,
          })),
        },
      },
      include: { sources: { orderBy: { position: 'asc' } } },
    });
    return toOutcome(stored);
  }

  /** Latest research shown with an idea (summary + sources). */
  async latestForIdea(
    workspaceId: string,
    ideaId: string,
  ): Promise<{ summary: string | null; sources: Source[] }> {
    const result = await this.prisma.researchResult.findFirst({
      where: { workspaceId, ideaId },
      orderBy: { createdAt: 'desc' },
      include: { sources: { orderBy: { position: 'asc' } } },
    });
    if (!result) return { summary: null, sources: [] };
    return { summary: result.summary || null, sources: result.sources.map(toSource) };
  }

  private async fromCache(cacheKey: string): Promise<CachedResearch | null> {
    const raw = await this.redis.get(`research:${cacheKey}`).catch(() => null);
    if (!raw) return null;
    try {
      return { ...(JSON.parse(raw) as CachedResearch), provider: 'cache' };
    } catch {
      return null;
    }
  }

  private async search(request: ResearchRequest, now: Date): Promise<CachedResearch> {
    const input = {
      topic: request.topic,
      audience: request.audience || undefined,
      recencyDays: 30,
    };
    const providers: SearchPort[] = [];
    if (this.primary.available && (await this.underGroundingLimit(now)))
      providers.push(this.primary);
    if (this.fallback.available) providers.push(this.fallback);

    for (const provider of providers) {
      try {
        const result = await provider.search(input);
        await this.usage.record(result.usage, {
          workspaceId: request.workspaceId,
          runId: request.runId,
          operation: 'research',
        });
        const { usage: _usage, ...rest } = result;
        return rest;
      } catch (error) {
        const kind = error instanceof AiProviderError ? error.kind : 'unknown';
        this.logger.warn({ err: error, provider: provider.name, kind }, 'Research provider failed');
      }
    }

    this.logger.warn(
      { runId: request.runId },
      'No research provider succeeded; writing without facts',
    );
    return { provider: 'none', summary: '', facts: [], sources: [] };
  }

  /** Counts grounded requests per UTC day so we stay under Google's daily cap. */
  private async underGroundingLimit(now: Date): Promise<boolean> {
    const key = groundingCounterKey(now);
    try {
      const count = await this.redis.incr(key);
      if (count === 1) await this.redis.expire(key, 2 * 24 * 60 * 60);
      return count <= this.config.GROUNDING_DAILY_LIMIT;
    } catch {
      return true;
    }
  }
}

function toSource(source: ResearchSource): Source {
  return { id: source.id, url: source.url, title: source.title, publisher: source.publisher };
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./u, '');
  } catch {
    return null;
  }
}

function toOutcome(result: ResultWithSources): ResearchOutcome {
  const byPosition = new Map(result.sources.map((source) => [source.position, source]));
  const facts = StoredFactsSchema.parse(result.facts).map((fact) => {
    const sources = fact.sourcePositions
      .map((position) => byPosition.get(position))
      .filter((source): source is ResearchSource => source !== undefined);
    return {
      ref: fact.ref,
      text: fact.text,
      sourceIds: sources.map((source) => source.id),
      sourceHost: sources[0] ? hostOf(sources[0].url) : null,
    };
  });
  return {
    provider: result.provider,
    summary: result.summary,
    facts,
    sources: result.sources.map(toSource),
  };
}
