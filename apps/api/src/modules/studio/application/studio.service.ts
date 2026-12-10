import {
  type CreateIdeaRequest,
  type GeneratedPost,
  type Idea,
  type IdeaListItem,
  type PageQuery,
  type PostBody,
  PostBodySchema,
  type PostReview,
  PostReviewSchema,
  type Run,
  type RunStatus,
  type Tone,
} from '@acs/contracts';
import type { Platform } from '@acs/platform-rules';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  ContentIdea,
  GeneratedPost as PostRow,
  GenerationRun,
  PostVersion,
} from '@prisma/client';

import { PrismaService, type Tx } from '../../../platform/database';
import { Errors } from '../../../platform/http';

const TERMINAL: RunStatus[] = ['done', 'failed'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export interface RunContext {
  run: { id: string; workspaceId: string; ideaId: string; status: RunStatus };
  idea: {
    id: string;
    prompt: string;
    tone: Tone;
    audience: string;
    platforms: Platform[];
    researchEnabled: boolean;
    brandId: string | null;
  };
}

export interface PostToSave {
  platform: Platform;
  body: PostBody;
  review: PostReview | null;
}

function toIdea(row: ContentIdea): Idea {
  return {
    id: row.id,
    prompt: row.prompt,
    tone: row.tone,
    audience: row.audience,
    platforms: row.platforms,
    researchEnabled: row.researchEnabled,
    createdAt: row.createdAt.toISOString(),
  };
}

function toRun(row: GenerationRun): Run {
  return {
    id: row.id,
    ideaId: row.ideaId,
    status: row.status,
    error: row.error,
    createdAt: row.createdAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
  };
}

function toPost(row: PostRow, version: PostVersion): GeneratedPost {
  return {
    id: row.id,
    platform: row.platform,
    current: {
      id: version.id,
      versionNo: version.versionNo,
      author: version.author,
      body: PostBodySchema.parse(version.body),
      review: version.review === null ? null : PostReviewSchema.parse(version.review),
      createdAt: version.createdAt.toISOString(),
    },
  };
}

@Injectable()
export class StudioService {
  constructor(private readonly prisma: PrismaService) {}

  async createIdeaWithRun(input: {
    runId: string;
    workspaceId: string;
    userId: string;
    request: CreateIdeaRequest;
    creditsReserved: number;
    promptVersions: Record<string, string>;
  }): Promise<{ ideaId: string }> {
    const idea = await this.prisma.contentIdea.create({
      data: {
        workspaceId: input.workspaceId,
        createdById: input.userId,
        brandId: input.request.brandId,
        prompt: input.request.prompt,
        tone: input.request.tone,
        audience: input.request.audience,
        platforms: input.request.platforms,
        researchEnabled: input.request.researchEnabled,
        runs: {
          create: {
            id: input.runId,
            workspaceId: input.workspaceId,
            creditsReserved: input.creditsReserved,
            promptVersions: input.promptVersions,
          },
        },
      },
    });
    return { ideaId: idea.id };
  }

  async getRunContext(runId: string): Promise<RunContext | null> {
    const run = await this.prisma.generationRun.findUnique({
      where: { id: runId },
      include: { idea: true },
    });
    if (!run) return null;
    return {
      run: { id: run.id, workspaceId: run.workspaceId, ideaId: run.ideaId, status: run.status },
      idea: {
        id: run.idea.id,
        prompt: run.idea.prompt,
        tone: run.idea.tone,
        audience: run.idea.audience,
        platforms: run.idea.platforms,
        researchEnabled: run.idea.researchEnabled,
        brandId: run.idea.brandId,
      },
    };
  }

  async getRun(workspaceId: string, runId: string): Promise<Run | null> {
    const run = await this.prisma.generationRun.findFirst({ where: { id: runId, workspaceId } });
    return run ? toRun(run) : null;
  }

  /** Moves a non-terminal run to a new in-progress status. Returns false if it was already finished. */
  async markStatus(runId: string, status: Exclude<RunStatus, 'done' | 'failed'>): Promise<boolean> {
    const now = new Date();
    const { count } = await this.prisma.generationRun.updateMany({
      where: { id: runId, status: { notIn: TERMINAL } },
      data: { status },
    });
    await this.prisma.generationRun.updateMany({
      where: { id: runId, startedAt: null },
      data: { startedAt: now },
    });
    return count > 0;
  }

  async markDone(runId: string): Promise<boolean> {
    const { count } = await this.prisma.generationRun.updateMany({
      where: { id: runId, status: { notIn: TERMINAL } },
      data: { status: 'done', finishedAt: new Date(), errorCode: null, error: null },
    });
    return count > 0;
  }

  async markFailed(runId: string, code: string, message: string): Promise<boolean> {
    const { count } = await this.prisma.generationRun.updateMany({
      where: { id: runId, status: { notIn: TERMINAL } },
      data: {
        status: 'failed',
        finishedAt: new Date(),
        errorCode: code.slice(0, 60),
        error: message.slice(0, 500),
      },
    });
    return count > 0;
  }

  async runHasPosts(runId: string): Promise<boolean> {
    return (await this.prisma.postVersion.count({ where: { runId } })) > 0;
  }

  async findStuckRuns(olderThan: Date): Promise<Array<{ id: string; updatedAt: Date }>> {
    return this.prisma.generationRun.findMany({
      where: { status: { notIn: TERMINAL }, updatedAt: { lt: olderThan } },
      select: { id: true, updatedAt: true },
      orderBy: { updatedAt: 'asc' },
      take: 100,
    });
  }

  /** Saves the run's posts as new AI versions, all-or-nothing. */
  async savePostsFromRun(input: {
    workspaceId: string;
    ideaId: string;
    runId: string;
    posts: PostToSave[];
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      for (const post of input.posts) {
        const row = await tx.generatedPost.upsert({
          where: { ideaId_platform: { ideaId: input.ideaId, platform: post.platform } },
          create: { workspaceId: input.workspaceId, ideaId: input.ideaId, platform: post.platform },
          update: {},
        });
        await this.addVersion(tx, row, 'ai', post.body, post.review, input.runId);
      }
    });
  }

  /** A user edit becomes a new version; history is never overwritten. */
  async saveUserVersion(
    workspaceId: string,
    postId: string,
    body: PostBody,
    review: PostReview,
  ): Promise<GeneratedPost> {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.generatedPost.findFirst({ where: { id: postId, workspaceId } });
      if (!row) throw Errors.notFound('Post');
      const version = await this.addVersion(tx, row, 'user', body, review, null);
      return toPost(row, version);
    });
  }

  async getPostPlatform(workspaceId: string, postId: string): Promise<Platform> {
    const row = await this.prisma.generatedPost.findFirst({
      where: { id: postId, workspaceId },
      select: { platform: true },
    });
    if (!row) throw Errors.notFound('Post');
    return row.platform;
  }

  /** Keyset pagination on UUIDv7 ids (time-ordered), newest first. */
  async listIdeas(
    workspaceId: string,
    page: PageQuery,
  ): Promise<{ items: IdeaListItem[]; nextCursor: string | null }> {
    if (page.cursor && !UUID.test(page.cursor)) throw Errors.validation('Invalid cursor.');
    const rows = await this.prisma.contentIdea.findMany({
      where: { workspaceId, ...(page.cursor ? { id: { lt: page.cursor } } : {}) },
      orderBy: { id: 'desc' },
      take: page.limit + 1,
      include: {
        runs: { orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
        _count: { select: { posts: true } },
      },
    });
    const hasMore = rows.length > page.limit;
    const items = rows.slice(0, page.limit).map((row) => ({
      ...toIdea(row),
      status: row.runs[0]?.status ?? null,
      postCount: row._count.posts,
    }));
    return { items, nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null };
  }

  async getIdeaWithPosts(
    workspaceId: string,
    ideaId: string,
  ): Promise<{ idea: Idea; run: Run | null; posts: GeneratedPost[] }> {
    const idea = await this.prisma.contentIdea.findFirst({
      where: { id: ideaId, workspaceId },
      include: {
        runs: { orderBy: { createdAt: 'desc' }, take: 1 },
        posts: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!idea) throw Errors.notFound('Idea');

    const versionIds = idea.posts
      .map((post) => post.currentVersionId)
      .filter((id): id is string => id !== null);
    const versions = await this.prisma.postVersion.findMany({ where: { id: { in: versionIds } } });
    const versionById = new Map(versions.map((version) => [version.id, version]));

    const posts = idea.posts.flatMap((post) => {
      const version = post.currentVersionId ? versionById.get(post.currentVersionId) : undefined;
      return version ? [toPost(post, version)] : [];
    });

    return { idea: toIdea(idea), run: idea.runs[0] ? toRun(idea.runs[0]) : null, posts };
  }

  private async addVersion(
    tx: Tx,
    post: PostRow,
    author: 'ai' | 'user',
    body: PostBody,
    review: PostReview | null,
    runId: string | null,
  ): Promise<PostVersion> {
    const latest = await tx.postVersion.aggregate({
      where: { postId: post.id },
      _max: { versionNo: true },
    });
    const version = await tx.postVersion.create({
      data: {
        workspaceId: post.workspaceId,
        postId: post.id,
        versionNo: (latest._max.versionNo ?? 0) + 1,
        author,
        body: body as unknown as Prisma.InputJsonObject,
        review: review === null ? Prisma.DbNull : (review as unknown as Prisma.InputJsonObject),
        runId,
      },
    });
    await tx.generatedPost.update({
      where: { id: post.id },
      data: { currentVersionId: version.id },
    });
    return version;
  }
}
