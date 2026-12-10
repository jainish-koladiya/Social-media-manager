import {
  type CreateWorkspaceRequest,
  CreateWorkspaceRequestSchema,
  type MeResponse,
  type SessionUser,
  type WorkspaceSummary,
} from '@acs/contracts';
import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';

import { ZodPipe } from '../../../platform/http';
import { CurrentUser, RateLimit } from '../../../platform/security';
import { WorkspaceService } from '../application/workspace.service';
import { WorkspaceGuard } from './workspace.guard';

@Controller('v1')
export class WorkspaceController {
  constructor(private readonly workspaces: WorkspaceService) {}

  /** The signed-in user and every workspace they belong to. */
  @Get('me')
  async me(@CurrentUser() user: SessionUser): Promise<MeResponse> {
    return { user, workspaces: await this.workspaces.listForUser(user.id) };
  }

  @RateLimit({ bucket: 'create-workspace', limit: 10, windowSeconds: 86_400, by: 'user' })
  @Post('workspaces')
  create(
    @CurrentUser() user: SessionUser,
    @Body(new ZodPipe(CreateWorkspaceRequestSchema)) body: CreateWorkspaceRequest,
  ): Promise<WorkspaceSummary> {
    return this.workspaces.create(user.id, body.name);
  }

  @UseGuards(WorkspaceGuard)
  @Get('workspaces/:workspaceId')
  get(
    @CurrentUser() user: SessionUser,
    @Param('workspaceId') workspaceId: string,
  ): Promise<WorkspaceSummary> {
    return this.workspaces.summary(workspaceId, user.id);
  }
}
