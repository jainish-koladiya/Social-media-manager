import type { RunStatus } from '@acs/contracts';
import { buildWriterPrompt } from '@acs/prompts';
import { Inject, Injectable, Logger } from '@nestjs/common';

import { LLM_PORT, type LlmPort } from '../../../platform/ai';
import { PlansService } from '../../billing';
import { BrandService } from '../../brand';
import { CreditsService } from '../../credits';
import { type ResearchOutcome, ResearchService } from '../../research';
import { ReviewService } from '../../review';
import { type RunContext, StudioService } from '../../studio';
import { UsageService } from '../../usage';
import { type RunFailure, describeFailure } from '../domain/failures';
import { WriterOutputSchema, toPostBodies } from '../domain/writer-output';
import { RunEventsService } from './run-events.service';

const WRITER_MAX_OUTPUT_TOKENS = 6000;

/**
 * Worker side: research -> write -> review -> save, for one run.
 * Each step is safe to repeat: research is stored per run, and if posts
 * were already saved a retry skips straight to settling credits.
 */
@Injectable()
export class GenerationPipeline {
  private readonly logger = new Logger(GenerationPipeline.name);

  constructor(
    private readonly studio: StudioService,
    private readonly research: ResearchService,
    private readonly review: ReviewService,
    private readonly credits: CreditsService,
    private readonly plans: PlansService,
    private readonly brands: BrandService,
    private readonly usage: UsageService,
    private readonly events: RunEventsService,
    @Inject(LLM_PORT) private readonly llm: LlmPort,
  ) {}

  /** Throws only when the error is retryable and attempts remain (BullMQ retries). */
  async execute(runId: string, options: { finalAttempt: boolean }): Promise<void> {
    const context = await this.studio.getRunContext(runId);
    if (!context) {
      this.logger.warn({ runId }, 'Run not found; dropping job');
      return;
    }
    if (context.run.status === 'done' || context.run.status === 'failed') return;

    try {
      if (!(await this.studio.runHasPosts(runId))) {
        await this.generate(context);
      }
      await this.credits.commit(runId);
      if (await this.studio.markDone(runId)) {
        await this.events.publish({
          type: 'done',
          runId,
          ideaId: context.run.ideaId,
          at: new Date().toISOString(),
        });
      }
    } catch (error) {
      const failure = describeFailure(error);
      if (failure.retryable && !options.finalAttempt) {
        this.logger.warn({ err: error, runId }, 'Run step failed; will retry');
        throw error;
      }
      this.logger.error({ err: error, runId, code: failure.code }, 'Run failed');
      await this.fail(runId, failure);
    }
  }

  /** Marks the run failed, refunds its credits and tells the browser. Idempotent. */
  async fail(runId: string, failure: RunFailure): Promise<void> {
    const changed = await this.studio.markFailed(runId, failure.code, failure.message);
    await this.credits.release(runId);
    if (changed) {
      await this.events.publish({
        type: 'failed',
        runId,
        code: failure.code,
        message: failure.message,
        at: new Date().toISOString(),
      });
    }
  }

  private async generate({ run, idea }: RunContext): Promise<void> {
    const plan = await this.plans.planFor(run.workspaceId);

    let research: ResearchOutcome | null = null;
    if (idea.researchEnabled) {
      await this.setStatus(run.id, 'researching');
      research = await this.research.researchForRun({
        workspaceId: run.workspaceId,
        ideaId: idea.id,
        runId: run.id,
        topic: idea.prompt,
        audience: idea.audience,
      });
    }

    await this.setStatus(run.id, 'writing');
    const brand = await this.brands.forWriter(run.workspaceId, idea.brandId);
    const facts = research?.facts ?? [];
    const prompt = buildWriterPrompt({
      idea: idea.prompt,
      tone: idea.tone,
      audience: idea.audience,
      platforms: idea.platforms,
      brand,
      facts: facts.map((fact) => ({
        ref: fact.ref,
        text: fact.text,
        source: fact.sourceHost ?? undefined,
      })),
    });
    const written = await this.llm.generateJson({
      tier: plan.limits.writerModel,
      system: prompt.system,
      user: prompt.user,
      schema: WriterOutputSchema,
      maxOutputTokens: WRITER_MAX_OUTPUT_TOKENS,
      temperature: 0.8,
    });
    await this.usage.record(written.usage, {
      workspaceId: run.workspaceId,
      runId: run.id,
      operation: 'write',
    });
    const bodies = toPostBodies(written.data, idea.platforms, facts);

    await this.setStatus(run.id, 'reviewing');
    const posts = [...bodies].map(([platform, body]) => ({ platform, body }));
    const reviews = await this.review.reviewWithAi({
      workspaceId: run.workspaceId,
      runId: run.id,
      posts,
      brandVoice: brand?.voice || null,
    });

    await this.studio.savePostsFromRun({
      workspaceId: run.workspaceId,
      ideaId: idea.id,
      runId: run.id,
      posts: posts.map((post) => ({ ...post, review: reviews.get(post.platform) ?? null })),
    });
  }

  private async setStatus(
    runId: string,
    status: Exclude<RunStatus, 'queued' | 'done' | 'failed'>,
  ): Promise<void> {
    if (await this.studio.markStatus(runId, status)) {
      await this.events.publish({ type: 'status', runId, status, at: new Date().toISOString() });
    }
  }
}
