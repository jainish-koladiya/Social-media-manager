import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { EmailModule } from './integrations/email/email.module';
import { GeminiModule } from './integrations/gemini/gemini.module';
import { TavilyModule } from './integrations/tavily/tavily.module';
import { BillingModule } from './modules/billing';
import { BrandModule } from './modules/brand';
import { CreditsModule } from './modules/credits';
import { GenerationModule, GenerationWorkerModule } from './modules/generation';
import { IdentityModule } from './modules/identity';
import { StudioModule } from './modules/studio';
import { WorkspaceModule } from './modules/workspace';
import { HealthModule } from './platform/health';
import { ApiExceptionFilter } from './platform/http';
import { PlatformModule } from './platform/platform.module';
import { SecurityModule } from './platform/security';

/**
 * Local development convenience: run the queue processors inside the API
 * process (WORKER_IN_PROCESS=true). Production runs main.worker separately;
 * the env schema refuses this flag in production.
 */
const inProcessWorker = process.env['WORKER_IN_PROCESS'] === 'true' ? [GenerationWorkerModule] : [];

/** The HTTP API process. */
@Module({
  imports: [
    PlatformModule,
    SecurityModule,
    EmailModule,
    GeminiModule,
    TavilyModule,
    HealthModule,
    IdentityModule,
    CreditsModule,
    BillingModule,
    WorkspaceModule,
    BrandModule,
    StudioModule,
    GenerationModule,
    ...inProcessWorker,
  ],
  providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule {}
