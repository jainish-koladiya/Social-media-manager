import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import type { Queue } from 'bullmq';

import { type GenerationJobData, QUEUES } from '../../../platform/queue';
import { StudioService } from '../../studio';
import { TIMEOUT_FAILURE } from '../domain/failures';
import { GenerationPipeline } from './generation.pipeline';

const STALE_AFTER_MS = 15 * 60 * 1000;
const HARD_LIMIT_MS = 60 * 60 * 1000;
const LIVE_JOB_STATES = new Set([
  'active',
  'waiting',
  'delayed',
  'prioritized',
  'waiting-children',
]);

/**
 * Fails runs that stopped making progress (crashed worker, lost job) and
 * refunds their credits. Runs whose job is still alive in the queue get up
 * to an hour before they are stopped.
 */
@Injectable()
export class RunSweeperService {
  private readonly logger = new Logger(RunSweeperService.name);

  constructor(
    private readonly studio: StudioService,
    private readonly pipeline: GenerationPipeline,
    @InjectQueue(QUEUES.generation) private readonly queue: Queue<GenerationJobData>,
  ) {}

  async sweep(now = new Date()): Promise<number> {
    const stale = await this.studio.findStuckRuns(new Date(now.getTime() - STALE_AFTER_MS));
    let failed = 0;
    for (const run of stale) {
      const job = await this.queue.getJob(run.id);
      const state = job ? await job.getState() : 'missing';
      const withinHardLimit = now.getTime() - run.updatedAt.getTime() < HARD_LIMIT_MS;
      if (LIVE_JOB_STATES.has(state) && withinHardLimit) continue;

      await this.pipeline.fail(run.id, TIMEOUT_FAILURE);
      failed += 1;
    }
    if (failed > 0) this.logger.warn({ failed }, 'Stopped stuck runs and refunded credits');
    return failed;
  }
}
