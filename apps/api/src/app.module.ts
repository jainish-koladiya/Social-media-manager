import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';

import { HealthModule } from './platform/health';
import { ApiExceptionFilter } from './platform/http';
import { PlatformModule } from './platform/platform.module';

/** The HTTP API process. */
@Module({
  imports: [PlatformModule, HealthModule],
  providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule {}
