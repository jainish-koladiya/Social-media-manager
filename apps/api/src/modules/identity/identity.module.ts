import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { AuthService } from './application/auth.service';
import { AuthController } from './http/auth.controller';
import { SessionGuard } from './http/session.guard';
import { IdentityRepository } from './infrastructure/identity.repository';

@Module({
  controllers: [AuthController],
  providers: [IdentityRepository, AuthService, { provide: APP_GUARD, useClass: SessionGuard }],
  exports: [AuthService],
})
export class IdentityModule {}
