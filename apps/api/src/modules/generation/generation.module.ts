import { Module } from '@nestjs/common';

import { BillingModule } from '../billing';
import { BrandModule } from '../brand';
import { CreditsModule } from '../credits';
import { ResearchModule } from '../research';
import { ReviewModule } from '../review';
import { StudioModule } from '../studio';
import { UsageModule } from '../usage';
import { WorkspaceModule } from '../workspace';
import { GenerationPipeline } from './application/generation.pipeline';
import { GenerationService } from './application/generation.service';
import { RunEventsService } from './application/run-events.service';
import { RunSweeperService } from './application/run-sweeper.service';
import { GenerationController } from './http/generation.controller';
import { GenerationProcessor } from './jobs/generation.processor';
import { MaintenanceProcessor } from './jobs/maintenance.processor';

/** API side: start runs, report status, stream progress. */
@Module({
  imports: [WorkspaceModule, StudioModule, CreditsModule, BillingModule, BrandModule],
  controllers: [GenerationController],
  providers: [GenerationService, RunEventsService],
})
export class GenerationModule {}

/** Worker side: BullMQ processors for runs and housekeeping. */
@Module({
  imports: [
    StudioModule,
    ResearchModule,
    ReviewModule,
    CreditsModule,
    BillingModule,
    BrandModule,
    UsageModule,
  ],
  providers: [
    GenerationPipeline,
    RunEventsService,
    RunSweeperService,
    GenerationProcessor,
    MaintenanceProcessor,
  ],
})
export class GenerationWorkerModule {}
