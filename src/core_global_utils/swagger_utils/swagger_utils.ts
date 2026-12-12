import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiExtraModels,
  ApiHeader,
  ApiResponse,
  ApiSecurity,
  getSchemaPath,
  type ApiBodyOptions,
  type ApiResponseOptions,
} from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

type AnyZodSchema = z.ZodTypeAny;
type ZodDtoClass = ReturnType<typeof createZodDto>;

const dtoCache = new Map<string, ZodDtoClass>();

const pageDataSchema = {
  type: 'object',
  properties: {
    total_count: { type: 'number', example: 25 },
    page_count: { type: 'number', example: 10 },
    next_page: { type: 'boolean', example: true },
    page_index: { type: 'number', example: 0 },
  },
  required: ['total_count', 'page_count', 'next_page', 'page_index'],
};

const toWords = (value: string) =>
  value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();

const withSchemaName = <T extends AnyZodSchema>(name: string, schema: T): T =>
  schema.meta({ id: name }) as T;

const getZodDto = <T extends AnyZodSchema>(
  name: string,
  schema: T,
): ZodDtoClass => {
  if (dtoCache.has(name)) {
    return dtoCache.get(name)!;
  }

  const BaseDto = createZodDto(withSchemaName(name, schema)) as new (
    ...args: any[]
  ) => any;

  class NamedZodDto extends BaseDto {}

  Object.defineProperty(NamedZodDto, 'name', {
    value: name,
    writable: false,
  });

  const dtoClass = NamedZodDto as ZodDtoClass;

  dtoCache.set(name, dtoClass);

  return dtoClass;
};

const buildRefSchema = (
  dtoClass: ZodDtoClass,
  isArray: boolean,
): Record<string, any> => {
  if (isArray) {
    return {
      type: 'array',
      items: { $ref: getSchemaPath(dtoClass) },
    };
  }

  return {
    $ref: getSchemaPath(dtoClass),
  };
};

const getZodExample = (schema: AnyZodSchema): any => {
  if (schema instanceof z.ZodDefault) {
    const defaultValue = (schema._def as any).defaultValue;
    return typeof defaultValue === 'function' ? defaultValue() : defaultValue;
  }

  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    return getZodExample((schema as any).unwrap());
  }

  if (schema instanceof z.ZodObject) {
    const shape = schema.shape;
    const result: Record<string, any> = {};

    for (const key of Object.keys(shape)) {
      result[key] = getZodExample(shape[key] as AnyZodSchema);
    }

    return result;
  }

  if (schema instanceof z.ZodArray) {
    return [];
  }

  if (schema instanceof z.ZodString) {
    return '';
  }

  if (schema instanceof z.ZodNumber) {
    return 0;
  }

  if (schema instanceof z.ZodBoolean) {
    return false;
  }

  if (schema instanceof z.ZodEnum) {
    const values = (schema as any).options ?? [];
    return values[0] ?? '';
  }

  if (schema instanceof z.ZodRecord) {
    return {};
  }

  if (schema instanceof z.ZodUnion) {
    const options = (schema as any).options ?? [];
    return options.length ? getZodExample(options[0]) : null;
  }

  const def: any = (schema as any)._def;

  // Zod 4 pipe / transform / preprocess wrappers:
  // prefer output first, then input
  if (schema instanceof z.ZodPipe) {
    if (def?.out) {
      const outExample = getZodExample(def.out);
      if (outExample !== null && outExample !== undefined) return outExample;
    }
    if (def?.in) {
      const inExample = getZodExample(def.in);
      if (inExample !== null && inExample !== undefined) return inExample;
    }
  }

  // enum-like fallback
  if (def?.entries) {
    const values = Object.values(def.entries);
    return values[0] ?? '';
  }

  if (def?.values) {
    const values = Array.isArray(def.values)
      ? def.values
      : Object.values(def.values);
    return values[0] ?? '';
  }

  // generic wrapped-schema fallback
  if (def?.innerType) {
    const value = getZodExample(def.innerType);
    if (value !== null && value !== undefined) return value;
  }

  if (def?.schema) {
    const value = getZodExample(def.schema);
    if (value !== null && value !== undefined) return value;
  }

  if (def?.type) {
    const value = getZodExample(def.type);
    if (value !== null && value !== undefined) return value;
  }

  if (def?.out) {
    const value = getZodExample(def.out);
    if (value !== null && value !== undefined) return value;
  }

  if (def?.in) {
    const value = getZodExample(def.in);
    if (value !== null && value !== undefined) return value;
  }

  return null;
};

type RequestBodyDecoratorOptions = Pick<
  ApiBodyOptions,
  'description' | 'required'
> & {
  schemaName?: string;
};

export const ApiZodRequestBody = <T extends AnyZodSchema>(
  name: string,
  schema: T,
  options: RequestBodyDecoratorOptions = {},
) => {
  const schemaName = options.schemaName ?? `${name}Request`;
  const dtoClass = getZodDto(schemaName, schema);
  const example = getZodExample(schema);

  return applyDecorators(
    ApiExtraModels(dtoClass),
    ApiBody({
      type: dtoClass,
      required: options.required ?? true,
      examples: {
        default: {
          value: example,
        },
      },
    }),
  );
};

type BaseDecoratorOptions = Pick<
  ApiResponseOptions,
  'description' | 'status'
> & {
  messageExample?: string;
};

type CUBRDecoratorOptions = BaseDecoratorOptions & {
  dataSchema?: AnyZodSchema;
  dataIsArray?: boolean;
  dataSchemaName?: string;
};

export const ApiZodCUBRResponse = (
  name: string,
  options: CUBRDecoratorOptions = {},
) => {
  const entityLabel = toWords(name);
  const decorators: Array<ClassDecorator | MethodDecorator> = [];

  let dataSchema: Record<string, any> = {
    type: 'object',
    additionalProperties: true,
    example: {},
  };

  if (options.dataSchema) {
    const dtoClass = getZodDto(
      options.dataSchemaName ?? `${name}ResponseData`,
      options.dataSchema,
    );
    decorators.push(ApiExtraModels(dtoClass));
    dataSchema = buildRefSchema(dtoClass, options.dataIsArray ?? false);
  }

  decorators.push(
    ApiResponse({
      status: options.status ?? 200,
      schema: {
        type: 'object',
        properties: {
          status: { type: 'boolean', example: true },
          message: {
            type: 'string',
            example:
              options.messageExample ??
              `${entityLabel} created or updated successfully.`,
          },
          error: { type: 'string', example: '' },
          data: dataSchema,
          id: {
            type: 'string',
            example: '550e8400-e29b-41d4-a716-446655440000',
          },
        },
        required: ['status', 'message', 'error', 'data', 'id'],
      },
    }),
  );

  return applyDecorators(...decorators);
};

type FBRDecoratorOptions = BaseDecoratorOptions & {
  itemSchema?: AnyZodSchema;
  dataIsArray?: boolean;
  itemSchemaName?: string;
};

export const ApiZodFBRResponse = (
  name: string,
  options: FBRDecoratorOptions = {},
) => {
  const entityLabel = toWords(name);
  const decorators: Array<ClassDecorator | MethodDecorator> = [];

  let dataSchema: Record<string, any> =
    options.dataIsArray === false
      ? {
          type: 'object',
          additionalProperties: true,
          example: {},
        }
      : {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: true,
          },
          example: [],
        };

  if (options.itemSchema) {
    const dtoClass = getZodDto(
      options.itemSchemaName ?? `${name}ListItem`,
      options.itemSchema,
    );
    decorators.push(ApiExtraModels(dtoClass));
    dataSchema = buildRefSchema(dtoClass, options.dataIsArray ?? true);
  }

  decorators.push(
    ApiResponse({
      status: options.status ?? 200,
      description:
        options.description ?? `${entityLabel} list fetched successfully`,
      schema: {
        type: 'object',
        properties: {
          status: { type: 'boolean', example: true },
          message: {
            type: 'string',
            example: options.messageExample ?? 'Data found.',
          },
          page_data: pageDataSchema,
          data: dataSchema,
          error: { type: 'string', example: '' },
          summary_data: {
            type: 'object',
            additionalProperties: true,
            nullable: true,
          },
        },
        required: ['status', 'message', 'page_data', 'data', 'error'],
      },
    }),
  );

  return applyDecorators(...decorators);
};

export const ApiZodDBRResponse = (
  name: string,
  options: BaseDecoratorOptions = {},
) => {
  const entityLabel = toWords(name);

  return ApiResponse({
    status: options.status ?? 200,
    description: options.description ?? `${entityLabel} delete response`,
    schema: {
      type: 'object',
      properties: {
        status: { type: 'boolean', example: true },
        message: {
          type: 'string',
          example:
            options.messageExample ?? `${entityLabel} deleted successfully.`,
        },
        error: { type: 'string', example: '' },
      },
      required: ['status', 'message', 'error'],
    },
  });
};

export const ApiZodSBRResponse = (
  name: string,
  options: BaseDecoratorOptions = {},
) => {
  const entityLabel = toWords(name);

  return ApiResponse({
    status: options.status ?? 200,
    description: options.description ?? `${entityLabel} simple response`,
    schema: {
      type: 'object',
      properties: {
        status: { type: 'boolean', example: true },
        message: {
          type: 'string',
          example: options.messageExample ?? `${entityLabel} success.`,
        },
      },
      required: ['status', 'message'],
    },
  });
};

export function ApiSecurityRequired(...schemes: string[]) {
  return applyDecorators(...schemes.map((name) => ApiSecurity(name)));
}

export function ApiHeadersRequired(...headers: string[]) {
  return applyDecorators(
    ...headers.map((name) =>
      ApiHeader({
        name,
        required: true,
      }),
    ),
  );
}

export const HEADER_KEYS = {
  API_KEY: 'X-API-KEY',
  API_CODE: 'X-API-CODE',
  USER_ID: 'X-USER-ID',
  USER_TYPE: 'X-USER-TYPE',
  AUTHORIZATION: 'Authorization',
} as const;

export const ApiZodCBRResponse = (
  name: string,
  options: CUBRDecoratorOptions = {},
) => {
  const decorators: Array<ClassDecorator | MethodDecorator> = [];
  let dataSchema: Record<string, any> = {
    type: 'object',
    additionalProperties: true,
  };
  if (options.dataSchema) {
    const dtoClass = getZodDto(
      options.dataSchemaName ?? name + 'CustomResponseData',
      options.dataSchema,
    );
    decorators.push(ApiExtraModels(dtoClass));
    dataSchema = buildRefSchema(dtoClass, options.dataIsArray ?? false);
  }
  decorators.push(
    ApiResponse({
      status: options.status ?? 200,
      description: options.description ?? toWords(name) + ' custom response',
      schema: {
        type: 'object',
        properties: {
          status: { type: 'boolean', example: true },
          message: {
            type: 'string',
            example:
              options.messageExample ?? 'Operation completed successfully.',
          },
          error: { type: 'string', example: '' },
          data: dataSchema,
        },
        required: ['status', 'message', 'error', 'data'],
      },
    }),
  );
  return applyDecorators(...decorators);
};
