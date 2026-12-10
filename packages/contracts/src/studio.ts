import { PLATFORMS } from '@acs/platform-rules';
import { z } from 'zod';

import { Id, IsoDate, PlatformSchema } from './common';

export const TONES = ['professional', 'friendly', 'bold', 'educational', 'witty'] as const;
export const ToneSchema = z.enum(TONES);
export type Tone = z.infer<typeof ToneSchema>;

export const IDEA_MAX_LENGTH = 500;

export const CreateIdeaRequestSchema = z.object({
  prompt: z.string().trim().min(3).max(IDEA_MAX_LENGTH),
  tone: ToneSchema.default('professional'),
  audience: z.string().trim().max(200).default(''),
  platforms: z
    .array(PlatformSchema)
    .min(1)
    .max(PLATFORMS.length)
    .default([...PLATFORMS])
    .transform((list) => Array.from(new Set(list))),
  researchEnabled: z.boolean().default(true),
  brandId: Id.nullable().default(null),
});
export type CreateIdeaRequest = z.infer<typeof CreateIdeaRequestSchema>;
export type CreateIdeaInput = z.input<typeof CreateIdeaRequestSchema>;

export const CreateIdeaResponseSchema = z.object({
  ideaId: Id,
  runId: Id,
  creditsReserved: z.number().int(),
});
export type CreateIdeaResponse = z.infer<typeof CreateIdeaResponseSchema>;

export const RUN_STATUSES = [
  'queued',
  'researching',
  'writing',
  'reviewing',
  'done',
  'failed',
] as const;
export const RunStatusSchema = z.enum(RUN_STATUSES);
export type RunStatus = z.infer<typeof RunStatusSchema>;

export const RunSchema = z.object({
  id: Id,
  ideaId: Id,
  status: RunStatusSchema,
  error: z.string().nullable(),
  createdAt: IsoDate,
  finishedAt: IsoDate.nullable(),
});
export type Run = z.infer<typeof RunSchema>;

/** Events streamed over SSE at GET /v1/runs/:runId/events */
export const RunEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('status'), runId: Id, status: RunStatusSchema, at: IsoDate }),
  z.object({ type: z.literal('done'), runId: Id, ideaId: Id, at: IsoDate }),
  z.object({
    type: z.literal('failed'),
    runId: Id,
    code: z.string(),
    message: z.string(),
    at: IsoDate,
  }),
]);
export type RunEvent = z.infer<typeof RunEventSchema>;

export const SourceSchema = z.object({
  id: Id,
  url: z.string().url(),
  title: z.string(),
  publisher: z.string().nullable(),
});
export type Source = z.infer<typeof SourceSchema>;

export const PostBodySchema = z.object({
  text: z.string().max(65000),
  title: z.string().max(300).nullable().default(null),
  subreddit: z
    .string()
    .regex(/^[A-Za-z0-9_]{2,21}$/u, 'Subreddit name without r/')
    .nullable()
    .default(null),
  imagePrompt: z.string().max(1000).nullable().default(null),
  sourceIds: z.array(Id).default([]),
});
export type PostBody = z.infer<typeof PostBodySchema>;

export const ReviewIssueSchema = z.object({
  code: z.string(),
  severity: z.enum(['error', 'warning', 'info']),
  message: z.string(),
});

export const PostReviewSchema = z.object({
  score: z.number().int().min(0).max(100),
  issues: z.array(ReviewIssueSchema),
  suggestions: z.array(z.string()),
});
export type PostReview = z.infer<typeof PostReviewSchema>;

export const PostVersionSchema = z.object({
  id: Id,
  versionNo: z.number().int().positive(),
  author: z.enum(['ai', 'user']),
  body: PostBodySchema,
  review: PostReviewSchema.nullable(),
  createdAt: IsoDate,
});
export type PostVersion = z.infer<typeof PostVersionSchema>;

export const GeneratedPostSchema = z.object({
  id: Id,
  platform: PlatformSchema,
  current: PostVersionSchema,
});
export type GeneratedPost = z.infer<typeof GeneratedPostSchema>;

export const IdeaSchema = z.object({
  id: Id,
  prompt: z.string(),
  tone: ToneSchema,
  audience: z.string(),
  platforms: z.array(PlatformSchema),
  researchEnabled: z.boolean(),
  createdAt: IsoDate,
});
export type Idea = z.infer<typeof IdeaSchema>;

export const IdeaBundleSchema = z.object({
  idea: IdeaSchema,
  run: RunSchema.nullable(),
  summary: z.string().nullable(),
  sources: z.array(SourceSchema),
  posts: z.array(GeneratedPostSchema),
});
export type IdeaBundle = z.infer<typeof IdeaBundleSchema>;

export const IdeaListItemSchema = IdeaSchema.extend({
  status: RunStatusSchema.nullable(),
  postCount: z.number().int(),
});
export type IdeaListItem = z.infer<typeof IdeaListItemSchema>;

export const SavePostVersionRequestSchema = z.object({
  body: PostBodySchema,
});
export type SavePostVersionRequest = z.infer<typeof SavePostVersionRequestSchema>;
