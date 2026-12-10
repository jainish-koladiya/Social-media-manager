import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, type OnModuleInit } from '@nestjs/common';
import type { Job, Queue } from 'bullmq';

import { QUEUES, SWEEP_STUCK_RUNS_JOB } from '../../../platform/queue';
import { RunSweeperService } from '../application/run-sweeper.service';

const SWEEP_EVERY_MS = 5 * 60 * 1000;

@Processor(QUEUES.maintenance, { concurrency: 1 })
export class MaintenanceProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(MaintenanceProcessor.name);

  constructor(
    private readonly sweeper: RunSweeperService,
    @InjectQueue(QUEUES.maintenance) private readonly queue: Queue,
  ) {
    super();
  }

  /** Registers the repeatable sweep once; upsert keeps it single across workers. */
  async onModuleInit(): Promise<void> {
    await this.queue.upsertJobScheduler(
      SWEEP_STUCK_RUNS_JOB,
      { every: SWEEP_EVERY_MS },
      { name: SWEEP_STUCK_RUNS_JOB, opts: { removeOnComplete: true, removeOnFail: 50 } },
    );
  }

  async process(job: Job): Promise<void> {
    if (job.name === SWEEP_STUCK_RUNS_JOB) {
      await this.sweeper.sweep();
      return;
    }
    this.logger.warn({ name: job.name }, 'Unknown maintenance job');
  }
}
