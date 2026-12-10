import type { ZodType } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

/** Inline JSON Schema (no $refs) suitable for provider structured-output APIs. */
export function toProviderJsonSchema(schema: ZodType): Record<string, unknown> {
  const json = zodToJsonSchema(schema, { $refStrategy: 'none', target: 'jsonSchema7' }) as Record<
    string,
    unknown
  >;
  delete json['$schema'];
  return json;
}

/**
 * Pulls the JSON object out of a model reply that may be wrapped in a
 * markdown fence or have prose around it.
 */
export function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/iu.exec(text);
  const candidate = (fenced?.[1] ?? text).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) throw new SyntaxError('No JSON object in model output.');
  return JSON.parse(candidate.slice(start, end + 1));
}
