import { z } from 'zod';

const bool = (fallback: boolean) =>
  z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((value) => (value === undefined ? fallback : value === 'true' || value === '1'));

const optionalString = z
  .string()
  .optional()
  .transform((value) => (value && value.trim().length > 0 ? value.trim() : null));

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    WEB_ORIGIN: z.string().url(),

    DATABASE_URL: z.string().url(),
    REDIS_URL: z.string().url(),

    SESSION_COOKIE_NAME: z.string().min(1).default('acs_sid'),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    COOKIE_SECURE: bool(true),

    WORKER_IN_PROCESS: bool(false),
    REQUIRE_EMAIL_VERIFICATION: bool(true),

    GEMINI_API_KEY: optionalString,
    GEMINI_MODEL_FAST: z.string().min(1).default('gemini-3.8-flash'),
    GEMINI_MODEL_LITE: z.string().min(1).default('gemini-3.8-flash'),
    GEMINI_THINKING_LEVEL: z
      .enum(['low', 'high', ''])
      .optional()
      .transform((value) => (value ? value : null)),
    GEMINI_PRICE_INPUT_PER_M: z.coerce.number().nonnegative().default(1.5),
    GEMINI_PRICE_OUTPUT_PER_M: z.coerce.number().nonnegative().default(7.5),
    GROUNDING_PRICE_PER_1K: z.coerce.number().nonnegative().default(14),
    GROUNDING_DAILY_LIMIT: z.coerce.number().int().nonnegative().default(1400),

    TAVILY_API_KEY: optionalString,
    /** USD per basic search, for cost tracking. Check your Tavily plan. */
    TAVILY_PRICE_PER_SEARCH: z.coerce.number().nonnegative().default(0),

    EMAIL_FROM: z.string().min(3).default('AI Content Studio <no-reply@example.com>'),
    RESEND_API_KEY: optionalString,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    if (!env.GEMINI_API_KEY) {
      ctx.addIssue({ code: 'custom', path: ['GEMINI_API_KEY'], message: 'Required in production' });
    }
    if (!env.RESEND_API_KEY) {
      ctx.addIssue({ code: 'custom', path: ['RESEND_API_KEY'], message: 'Required in production' });
    }
    if (!env.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'Must be true in production',
      });
    }
    if (env.WORKER_IN_PROCESS) {
      ctx.addIssue({
        code: 'custom',
        path: ['WORKER_IN_PROCESS'],
        message: 'Run the worker as its own process in production',
      });
    }
  });

export type AppConfig = z.infer<typeof EnvSchema>;

/** Parses and validates process.env. Fails fast with every problem listed. */
export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return parsed.data;
}
