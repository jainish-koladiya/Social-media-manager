import {
  type GeneratedPost,
  type IdeaBundle,
  type IdeaListItem,
  PageQuery,
  type SavePostVersionRequest,
  SavePostVersionRequestSchema,
} from '@acs/contracts';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { ZodPipe } from '../../../platform/http';
import { CurrentMembership, type Membership, MinRole } from '../../../platform/security';
import { ResearchService } from '../../research';
import { ReviewService } from '../../review';
import { WorkspaceGuard } from '../../workspace';
import { StudioService } from '../application/studio.service';

@UseGuards(WorkspaceGuard)
@Controller('v1/workspaces/:workspaceId')
export class StudioController {
  constructor(
    private readonly studio: StudioService,
    private readonly research: ResearchService,
    private readonly review: ReviewService,
  ) {}

  @Get('ideas')
  listIdeas(
    @CurrentMembership() membership: Membership,
    @Query(new ZodPipe(PageQuery)) page: PageQuery,
  ): Promise<{ items: IdeaListItem[]; nextCursor: string | null }> {
    return this.studio.listIdeas(membership.workspaceId, page);
  }

  @Get('ideas/:ideaId')
  async getIdea(
    @CurrentMembership() membership: Membership,
    @Param('ideaId', ParseUUIDPipe) ideaId: string,
  ): Promise<IdeaBundle> {
    const [bundle, research] = await Promise.all([
      this.studio.getIdeaWithPosts(membership.workspaceId, ideaId),
      this.research.latestForIdea(membership.workspaceId, ideaId),
    ]);
    return { ...bundle, summary: research.summary, sources: research.sources };
  }

  /** Saves a user edit as a new version, re-checked against the platform rules. */
  @MinRole('editor')
  @Post('posts/:postId/versions')
  async saveVersion(
    @CurrentMembership() membership: Membership,
    @Param('postId', ParseUUIDPipe) postId: string,
    @Body(new ZodPipe(SavePostVersionRequestSchema)) request: SavePostVersionRequest,
  ): Promise<GeneratedPost> {
    const platform = await this.studio.getPostPlatform(membership.workspaceId, postId);
    const review = this.review.reviewWithRules(platform, request.body);
    return this.studio.saveUserVersion(membership.workspaceId, postId, request.body, review);
  }
}
