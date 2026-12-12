import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import type { z } from 'zod';

/** Instantiate with a schema at the parameter, e.g. @Body(new GlobalZodValidationPipe(Schema)). */
@Injectable()
export class GlobalZodValidationPipe<
  S extends z.ZodType = z.ZodType,
> implements PipeTransform<unknown, Promise<z.output<S>>> {
  constructor(private readonly schema: S) {}
  async transform(value: unknown): Promise<z.output<S>> {
    const result = await this.schema.safeParseAsync(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: result.error.issues.flatMap((issue) =>
          issue.code === 'unrecognized_keys'
            ? issue.keys.map((key) => ({
                field: [...issue.path, key].map(String).join('.'),
                message: `Unknown field: ${key}.`,
              }))
            : [
                {
                  field: issue.path.map(String).join('.'),
                  message: issue.message,
                },
              ],
        ),
      });
    }
    return result.data;
  }
}
export { GlobalZodValidationPipe as ZodValidationPipe };
