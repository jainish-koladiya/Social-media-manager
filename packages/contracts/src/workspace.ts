import { z } from 'zod';

import { Id } from './common';

export const ROLES = ['owner', 'admin', 'editor', 'viewer'] as const;
export const RoleSchema = z.enum(ROLES);
export type Role = z.infer<typeof RoleSchema>;

export const PLAN_CODES = ['free', 'pro', 'team'] as const;
export const PlanCodeSchema = z.enum(PLAN_CODES);
export type PlanCode = z.infer<typeof PlanCodeSchema>;

export const WorkspaceSummarySchema = z.object({
  id: Id,
  name: z.string(),
  slug: z.string(),
  role: RoleSchema,
  plan: PlanCodeSchema,
  creditBalance: z.number().int(),
});
export type WorkspaceSummary = z.infer<typeof WorkspaceSummarySchema>;

export const CreateWorkspaceRequestSchema = z.object({
  name: z.string().trim().min(2).max(60),
});
export type CreateWorkspaceRequest = z.infer<typeof CreateWorkspaceRequestSchema>;

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/u, 'Use a hex colour like #4F46E5');

export const BrandInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  voice: z.string().trim().max(500).default(''),
  audience: z.string().trim().max(300).default(''),
  website: z.string().url().max(300).nullable().default(null),
  colors: z
    .object({ primary: HexColor, secondary: HexColor })
    .default({ primary: '#4F46E5', secondary: '#0EA5E9' }),
  bannedPhrases: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
});
export type BrandInput = z.infer<typeof BrandInputSchema>;

export const BrandSchema = BrandInputSchema.extend({
  id: Id,
  workspaceId: Id,
});
export type Brand = z.infer<typeof BrandSchema>;
