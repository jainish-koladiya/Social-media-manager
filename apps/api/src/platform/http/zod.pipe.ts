import type { PipeTransform } from '@nestjs/common';
import type { ZodTypeAny, z } from 'zod';

/**
 * Validates and transforms a request part with a Zod schema from
 * @acs/contracts. Usage: `@Body(new ZodPipe(CreateIdeaRequestSchema)) body`.
 * A ZodError becomes a 400 VALIDATION_FAILED in the exception filter.
 */
export class ZodPipe<TSchema extends ZodTypeAny> implements PipeTransform<
  unknown,
  z.infer<TSchema>
> {
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.infer<TSchema> {
    return this.schema.parse(value);
  }
}
