import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { EmailModule } from './integrations/email/email.module';
import { IdentityModule } from './modules/identity';
import { HealthModule } from './platform/health';
import { ApiExceptionFilter } from './platform/http';
import { PlatformModule } from './platform/platform.module';
import { SecurityModule } from './platform/security';

/** The HTTP API process. */
@Module({
  imports: [PlatformModule, SecurityModule, EmailModule, HealthModule, IdentityModule],
  providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule {}
