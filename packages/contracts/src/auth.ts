import { z } from 'zod';

import { Id } from './common';
import { WorkspaceSummarySchema } from './workspace';

export const PASSWORD_MIN_LENGTH = 10;

export const SignUpRequestSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(PASSWORD_MIN_LENGTH).max(200),
});
export type SignUpRequest = z.infer<typeof SignUpRequestSchema>;

export const SignInRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});
export type SignInRequest = z.infer<typeof SignInRequestSchema>;

export const SessionUserSchema = z.object({
  id: Id,
  email: z.string().email(),
  name: z.string(),
  emailVerified: z.boolean(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

export const MeResponseSchema = z.object({
  user: SessionUserSchema,
  workspaces: z.array(WorkspaceSummarySchema),
});
export type MeResponse = z.infer<typeof MeResponseSchema>;
