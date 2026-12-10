import type { PostBody, PostReview } from '@acs/contracts';
import { PLATFORMS, type Platform } from '@acs/platform-rules';
import { buildReviewPrompt } from '@acs/prompts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';

import { LLM_PORT, type LlmPort } from '../../../platform/ai';
import { UsageService } from '../../usage';
import { buildReview, ruleIssues } from '../domain/scoring';

const ReviewOutputSchema = z.object({
  reviews: z.array(
    z.object({
      platform: z.enum(PLATFORMS),
      score: z.number().int().min(0).max(100),
      suggestions: z.array(z.string().max(300)).max(5).default([]),
    }),
  ),
});

export interface ReviewRequest {
  workspaceId: string;
  runId: string;
  posts: Array<{ platform: Platform; body: PostBody }>;
  brandVoice: string | null;
}

@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  constructor(
    @Inject(LLM_PORT) private readonly llm: LlmPort,
    private readonly usage: UsageService,
  ) {}

  /** Rule checks only; used for user edits (instant, free). */
  reviewWithRules(platform: Platform, body: PostBody): PostReview {
    return buildReview(platform, body, null);
  }

  /**
   * Rule checks plus an AI score and suggestions (Flash-Lite). If the AI
   * call fails, falls back to rule-only reviews instead of failing the run.
   */
  async reviewWithAi(request: ReviewRequest): Promise<Map<Platform, PostReview>> {
    const prompt = buildReviewPrompt(
      request.posts.map(({ platform, body }) => ({
        platform,
        text: body.text,
        title: body.title,
        knownIssues: ruleIssues(platform, body).map((issue) => issue.message),
      })),
      request.brandVoice,
    );

    let aiByPlatform = new Map<Platform, { score: number; suggestions: string[] }>();
    try {
      const result = await this.llm.generateJson({
        tier: 'lite',
        system: prompt.system,
        user: prompt.user,
        schema: ReviewOutputSchema,
        maxOutputTokens: 1500,
        temperature: 0.3,
      });
      await this.usage.record(result.usage, {
        workspaceId: request.workspaceId,
        runId: request.runId,
        operation: 'review',
      });
      aiByPlatform = new Map(result.data.reviews.map((review) => [review.platform, review]));
    } catch (error) {
      this.logger.warn(
        { err: error, runId: request.runId },
        'AI review failed; using rule checks only',
      );
    }

    return new Map(
      request.posts.map(({ platform, body }) => [
        platform,
        buildReview(platform, body, aiByPlatform.get(platform) ?? null),
      ]),
    );
  }
}
