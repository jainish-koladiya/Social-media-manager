import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { EmailModule } from './integrations/email/email.module';
import { BillingModule } from './modules/billing';
import { BrandModule } from './modules/brand';
import { CreditsModule } from './modules/credits';
import { IdentityModule } from './modules/identity';
import { WorkspaceModule } from './modules/workspace';
import { HealthModule } from './platform/health';
import { ApiExceptionFilter } from './platform/http';
import { PlatformModule } from './platform/platform.module';
import { SecurityModule } from './platform/security';

/** The HTTP API process. */
@Module({
  imports: [
    PlatformModule,
    SecurityModule,
    EmailModule,
    HealthModule,
    IdentityModule,
    CreditsModule,
    BillingModule,
    WorkspaceModule,
    BrandModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule {}
