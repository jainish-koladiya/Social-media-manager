import {
  type CreateIdeaRequest,
  type CreateIdeaResponse,
  ERROR_CODES,
  type SessionUser,
} from '@acs/contracts';
import { PROMPT_VERSIONS } from '@acs/prompts';
import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Queue } from 'bullmq';

import { APP_CONFIG, type AppConfig } from '../../../platform/config';
import { uuidv7 } from '../../../platform/database';
import { AppError, Errors } from '../../../platform/http';
import { GENERATION_JOB, type GenerationJobData, QUEUES } from '../../../platform/queue';
import type { Membership } from '../../../platform/security';
import { PlansService } from '../../billing';
import { BrandService } from '../../brand';
import { CreditsService, generationCost } from '../../credits';
import { StudioService } from '../../studio';

/** API side: validates, reserves credits, records the idea and queues the run. */
@Injectable()
export class GenerationService {
  private readonly logger = new Logger(GenerationService.name);

  constructor(
    private readonly studio: StudioService,
    private readonly credits: CreditsService,
    private readonly plans: PlansService,
    private readonly brands: BrandService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @InjectQueue(QUEUES.generation) private readonly queue: Queue<GenerationJobData>,
  ) {}

  async start(
    membership: Membership,
    user: SessionUser,
    request: CreateIdeaRequest,
  ): Promise<CreateIdeaResponse> {
    const workspaceId = membership.workspaceId;

    if (this.config.REQUIRE_EMAIL_VERIFICATION && !user.emailVerified) {
      throw new AppError(ERROR_CODES.FORBIDDEN, 'Verify your email to start creating posts.', 403);
    }
    const plan = await this.plans.planFor(workspaceId);
    if (request.researchEnabled && !plan.limits.liveResearch) {
      throw Errors.forbidden('Live research is on paid plans. Turn it off or upgrade.');
    }
    if (request.brandId && !(await this.brands.exists(workspaceId, request.brandId))) {
      throw Errors.notFound('Brand');
    }

    const cost = generationCost(request);
    const runId = uuidv7();
    await this.credits.reserve(workspaceId, runId, cost);

    let ideaId: string;
    try {
      ({ ideaId } = await this.studio.createIdeaWithRun({
        runId,
        workspaceId,
        userId: user.id,
        request,
        creditsReserved: cost,
        promptVersions: { ...PROMPT_VERSIONS },
      }));
    } catch (error) {
      await this.credits.release(runId);
      throw error;
    }

    try {
      // jobId = runId: a duplicate enqueue for the same run is ignored by BullMQ.
      await this.queue.add(GENERATION_JOB, { runId }, { jobId: runId });
    } catch (error) {
      this.logger.error({ err: error, runId }, 'Failed to enqueue run');
      await this.studio.markFailed(runId, 'ENQUEUE_FAILED', 'Could not start the run.');
      await this.credits.release(runId);
      throw error;
    }

    return { ideaId, runId, creditsReserved: cost };
  }
}
