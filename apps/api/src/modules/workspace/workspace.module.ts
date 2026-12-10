import { Module } from '@nestjs/common';

import { BillingModule } from '../billing';
import { CreditsModule } from '../credits';
import { WorkspaceService } from './application/workspace.service';
import { WorkspaceController } from './http/workspace.controller';
import { WorkspaceGuard } from './http/workspace.guard';

@Module({
  imports: [BillingModule, CreditsModule],
  controllers: [WorkspaceController],
  providers: [WorkspaceService, WorkspaceGuard],
  exports: [WorkspaceService, WorkspaceGuard],
})
export class WorkspaceModule {}
