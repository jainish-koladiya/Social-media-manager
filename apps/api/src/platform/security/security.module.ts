import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { IdempotencyInterceptor } from './idempotency.interceptor';
import { OriginGuard } from './origin.guard';
import { RateLimitGuard } from './rate-limit.guard';

/** HTTP-only security wiring. Imported by the API process, not the worker. */
@Module({
  providers: [
    { provide: APP_GUARD, useClass: OriginGuard },
    RateLimitGuard,
    IdempotencyInterceptor,
  ],
  exports: [RateLimitGuard, IdempotencyInterceptor],
})
export class SecurityModule {}
