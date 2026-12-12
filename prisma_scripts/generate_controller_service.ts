/// <reference types="node" />
/**
 * Generate annotated NestJS controllers and services, from the project root:
 * npx --prefix prisma_scripts tsx prisma_scripts/generate_controller_service.ts --force
 *
 * Keep validate_primsa_schema.ts, generate_codegen_configs.ts and
 * generate_zod_schemas.ts, generate_table_meta.ts and generate_delete_plan.ts
 * beside this file. Uses their current group contract
 * and the locked prettier@3.6.2 formatter. No documentation/module/custom files
 * are generated. No implicit primary/default/contact-vendor business rules.
 *
 * Gates: schema rules, native Prisma, current generated configuration and Zod,
 * runtime table/delete/cache configuration, project TypeScript and ESLint.
 * Cache settings are generated in src/core_table/table_cache_config.ts.
 * The existing Redis utility's CACHE_CONFIG initializer/import is wired to it;
 * its remaining code is preserved. All generated artifacts are linted fully;
 * the existing utility is typechecked fully and linted on the changed lines.
 * No destination changes until EVERY gate passes. Replacements are staged;
 * installation failure rolls back this batch. Never installs dependencies.
 * Requires project-local typescript and ESLint >=9 and a generated Prisma client.
 * --check is read-only. Without --force, existing outputs preserve the whole batch.
 * Exit 0 success/unchanged/skip; 1 invalid/stale; 2 tooling/input/I/O incomplete.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import type * as TS from 'typescript';
import {
  ann,
  attr,
  relation,
  CHILD_KINDS,
  validateSource,
  validateSchema,
  runPrismaGate,
  buildReport,
  renderConsole,
} from './validate_primsa_schema';
import type {
  Schema,
  Model,
  Field,
  Json,
  GroupSettings,
  RuleObject,
} from './validate_primsa_schema';
import {
  buildCodegenConfigs,
  loadCodegenGroups,
} from './generate_codegen_configs';
import {
  buildZodSchemas,
  renderZodSchemas,
  formatGeneratedTypeScript,
} from './generate_zod_schemas';
import { buildTableMeta } from './generate_table_meta';
import { renderDeletePlans } from './generate_delete_plan';

type Output = { path: string; source: string; lintRanges?: [number, number][] };
type Parent = { model: Model; field: Field; key: string; reference: string };
type Child = { model: Model; field: Field; kind: string; parent: Parent };
type API = { api_name: string; on_fields: string[]; fields: string[] };
export type Endpoint = {
  model: string;
  method: 'Post' | 'Put' | 'Delete';
  route: string;
  name: string;
  service: string;
  schema?: string;
  dto?: string;
  response: 'FBR' | 'CUBR' | 'DBR' | 'CBR';
  params: string[];
  args: string[];
};
type Context = {
  schema: Schema;
  models: Map<string, Model>;
  enums: Set<string>;
  parents: (model: Model) => Parent[];
  children: (model: Model) => Child[];
  owners: Map<string, Child>;
  keys: Map<string, string[]>;
};

const snake = (value: string): string =>
  value
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase();
const pascal = (value: string): string =>
  value
    .split('_')
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('');
const literal = (value: unknown): string => JSON.stringify(value);
const primary = (model: Model): string => {
  const fields = model.fields.filter((field) => attr(field, 'id'));
  if (fields.length !== 1)
    throw new Error(`${model.name}: requires one scalar primary key.`);
  return fields[0].name;
};
const object = (value: Json | undefined): RuleObject =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const strings = (value: Json | undefined): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
const directive = (model: Model, name: string): Json | undefined =>
  model.cache.find((item) => item.name === name)?.value;
const apis = (model: Model): API[] =>
  (model.update_apis ?? []).map((item) => {
    const value = object(item.value);
    return {
      api_name: String(value.api_name),
      on_fields: strings(value.on_fields),
      fields: strings(value.fields),
    };
  });
const inline = (model: Model): string[] =>
  model.fields
    .filter((field) => ann(field, 'file_key') && field.name !== 'file_key')
    .map((field) => field.name.slice(0, -4));
function required<T>(value: T | null | undefined, message: string): T {
  if (value == null) throw new Error(message);
  return value;
}

function createContext(schema: Schema, ts: typeof TS): Context {
  const models = new Map(schema.models.map((model) => [model.name, model]));
  const parents = (model: Model): Parent[] =>
    model.fields.flatMap((field) => {
      if (!models.has(field.type)) return [];
      const rel = relation(field);
      if (!rel.fields.length) return [];
      if (rel.fields.length !== 1 || rel.references.length !== 1)
        throw new Error(
          `${model.name}.${field.name}: composite relations are unsupported by the compact runtime helpers.`,
        );
      return [
        {
          model: required(models.get(field.type), field.type),
          field,
          key: rel.fields[0],
          reference: rel.references[0],
        },
      ];
    });
  const children = (model: Model): Child[] =>
    model.fields.flatMap((field) => {
      if (!models.has(field.type) || relation(field).fields.length) return [];
      const child = required(models.get(field.type), field.type);
      const candidates = parents(child).filter(
        (parent) =>
          parent.model.name === model.name &&
          relation(parent.field).name === relation(field).name,
      );
      const parent = required(
        candidates.length === 1 ? candidates[0] : undefined,
        `${model.name}.${field.name}: ambiguous inverse relation.`,
      );
      const kind = required(
        CHILD_KINDS.find((item) => ann(field, `generate_child_${item}_schema`)),
        `${model.name}.${field.name}: missing child kind.`,
      );
      return [{ model: child, field, parent, kind }];
    });
  const owners = new Map<string, Child>();
  for (const model of schema.models)
    for (const child of children(model))
      if (child.kind !== 'other') owners.set(child.model.name, child);
  const keys = new Map<string, string[]>();
  const source = ts.createSourceFile(
    'ZodSchemas.ts',
    buildZodSchemas(schema),
    ts.ScriptTarget.Latest,
    true,
  );
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (
        !ts.isIdentifier(declaration.name) ||
        !declaration.initializer ||
        !ts.isCallExpression(declaration.initializer)
      )
        continue;
      const arg = declaration.initializer.arguments[0];
      if (!arg || !ts.isObjectLiteralExpression(arg)) continue;
      keys.set(
        declaration.name.text,
        arg.properties.flatMap((property) =>
          ts.isPropertyAssignment(property) &&
          (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
            ? [property.name.text]
            : [],
        ),
      );
    }
  }
  for (const model of schema.models) {
    if (
      model.attributes.some((item) => ['map', 'schema'].includes(item.name)) ||
      model.fields.some((field) => attr(field, 'map'))
    )
      throw new Error(
        `${model.name}: mapped table/column/schema names are unsupported by the compact runtime helpers.`,
      );
  }
  return {
    schema,
    models,
    enums: new Set(schema.enums.map((item) => item.name)),
    parents,
    children,
    owners,
    keys,
  };
}

function uniques(model: Model): { fields: string[]; key: string }[] {
  const values = [{ fields: [primary(model)], key: primary(model) }];
  for (const field of model.fields)
    if (attr(field, 'unique'))
      values.push({ fields: [field.name], key: field.name });
  for (const attribute of model.attributes.filter(
    (item) => item.name === 'unique',
  )) {
    const match = attribute.args.match(/\[([^\]]+)\]/);
    const fields = required(match, `${model.name}: cannot parse @@unique.`)[1]
      .split(',')
      .map((item) => item.trim());
    const named = attribute.args.match(/\bname\s*:\s*"([^"]+)"/);
    values.push({ fields, key: named?.[1] ?? fields.join('_') });
  }
  return values;
}

function defaultValue(
  context: Context,
  field: Field,
  enumImports: Set<string>,
): string {
  const rule = object(ann(field, 'zod'));
  if (Object.prototype.hasOwnProperty.call(rule, 'default_value')) {
    if (
      context.enums.has(field.type) &&
      !field.list &&
      rule.default_value !== null
    ) {
      enumImports.add(field.type);
      return `${field.type}.${String(rule.default_value)}`;
    }
    return literal(rule.default_value);
  }
  if (field.optional) return 'null';
  const attribute = attr(field, 'default');
  if (attribute && context.enums.has(field.type)) {
    enumImports.add(field.type);
    return `${field.type}.${attribute.args}`;
  }
  if (field.list) return '[]';
  if (attribute && !/[A-Za-z_]\w*\(/.test(attribute.args)) {
    try {
      const value = JSON.parse(attribute.args);
      return literal(
        field.type === 'Json' && typeof value === 'string'
          ? JSON.parse(value)
          : value,
      );
    } catch {
      /* Enum values handled above. */
    }
  }
  if (field.type === 'String') return "''";
  if (['Int', 'Float', 'Decimal', 'BigInt'].includes(field.type)) return '0';
  if (field.type === 'Boolean') return 'false';
  if (field.type === 'Json') return '{}';
  return 'null';
}

function normalizer(
  context: Context,
  model: Model,
  keys: string[],
  enumImports: Set<string>,
  helpers: Set<string>,
): string {
  const parents = new Set(context.parents(model).map((parent) => parent.key));
  const prefixes = inline(model);
  return `normalise: (dto: Row): Row => ({${model.fields
    .filter(
      (field) =>
        keys.includes(field.name) &&
        !parents.has(field.name) &&
        !prefixes.some((prefix) => field.name.startsWith(prefix + '_')),
    )
    .map((field) => {
      const rule = object(ann(field, 'zod'));
      const type = String(
        rule.type ??
          (context.enums.has(field.type)
            ? field.list
              ? 'enum_array'
              : 'enum'
            : field.type === 'Int'
              ? 'int'
              : field.type === 'Float'
                ? 'float'
                : field.type === 'Boolean'
                  ? 'boolean'
                  : field.type === 'Json'
                    ? 'json_object'
                    : field.type === 'DateTime'
                      ? ann(field, 'date')
                        ? 'date'
                        : ann(field, 'time')
                          ? 'time'
                          : 'date_time'
                      : 'string'),
      );
      const helper = `d_${type}`;
      helpers.add(helper);
      if (context.enums.has(field.type)) enumImports.add(field.type);
      const fallback = defaultValue(context, field, enumImports);
      let inputType =
        type.endsWith('_array') && type !== 'json_array'
          ? (type.startsWith('enum')
              ? field.type
              : type.startsWith('string')
                ? 'string'
                : 'number') + '[]'
          : context.enums.has(field.type)
            ? field.type
            : ['int', 'float'].includes(type)
              ? 'number'
              : type === 'boolean'
                ? 'boolean'
                : type === 'json_object'
                  ? 'Record<string, unknown>'
                  : type === 'json_array'
                    ? 'unknown[]'
                    : 'string';
      // JSON helpers use their exported recursively typed JSON values.
      if (type.startsWith('json'))
        inputType = `Parameters<typeof ${helper}>[0]`;
      let call: string;
      const input = `(dto.${field.name} ?? ${fallback}) as ${inputType} | null`;
      if (type === 'string')
        call = `${helper}(${input}, ${fallback}, ${rule.trim !== false}, ${literal(rule.case ?? 'preserve')})`;
      else if (type === 'float')
        call = `${helper}(${input}, ${fallback === 'null' ? '0' : fallback}, ${rule.decimal_places ?? 2})`;
      else if (type === 'int')
        call = `${helper}(${input}, ${fallback === 'null' ? '0' : fallback})`;
      else if (['date', 'date_time', 'time'].includes(type))
        call = `${helper}(${input})`;
      else if (type.endsWith('_array') && !type.startsWith('json')) {
        const item = { ...object(rule.item) };
        const itemKeys =
          type === 'string_array'
            ? ['default_value', 'trim', 'case']
            : type === 'float_array'
              ? ['default_value', 'decimal_places']
              : ['default_value'];
        const options: string[] = Object.entries(item)
          .filter(([key]) => itemKeys.includes(key))
          .map(([key, value]) => {
            if (key === 'default_value' && type === 'enum_array') {
              enumImports.add(field.type);
              return `${key}: ${field.type}.${String(value)}`;
            }
            return `${key}: ${literal(value)}`;
          });
        if (type === 'enum_array' && !('default_value' in item)) {
          enumImports.add(field.type);
          const member = required(
            context.schema.enums.find((entry) => entry.name === field.type)
              ?.values[0],
            field.type,
          );
          options.push(`default_value: ${field.type}.${member}`);
        }
        call = `${helper}(${input}, ${fallback}, ${rule.unique === true}, {${options.join(',')}})`;
      } else call = `${helper}(${input}, ${fallback})`;
      if (field.optional)
        call = `dto.${field.name} == null ? ${field.type === 'Json' ? 'Prisma.DbNull' : 'null'} : ${call}`;
      return `${field.name}: ${call},`;
    })
    .join('\n')} })`.replace(
    /normalise: \(dto: Row\): Row => \(\{\s*\}\)/,
    'normalise: (): Row => ({})',
  );
}

function descriptor(
  context: Context,
  model: Model,
  enumImports: Set<string>,
  helpers: Set<string>,
): string {
  const keys = context.keys.get(model.name + 'Schema') ?? [];
  const parents = context.parents(model);
  const children = context.children(model);
  const history = model.fields.flatMap((field) => {
    const historyName = ann(field, 'history_table');
    if (!historyName) return [];
    const child = required(
      children.find(
        (item) => item.model.name === historyName && item.kind === 'history',
      ),
      `${model.name}.${field.name}: history owner missing.`,
    );
    return [
      {
        field: field.name,
        history_model: child.model.name,
        child_key: child.parent.key,
        old_field: `old_${field.name}`,
        new_field: `new_${field.name}`,
        ...(child.model.fields.some((item) => item.name === 'changed_date_time')
          ? { changed_date_time_field: 'changed_date_time' }
          : {}),
      },
    ];
  });
  const auto = model.fields.flatMap((field) => {
    const value = ann(field, 'auto_generate');
    return value ? [{ field: field.name, ...object(value) }] : [];
  });
  const normalised = model.fields.flatMap((field) => {
    const from = ann(field, 'normalise_from');
    if (!from) return [];
    const [alias, source] = String(from).split('.');
    return [
      {
        field: field.name,
        parent: alias,
        source,
        fallback: defaultValue(context, field, enumImports),
      },
    ];
  });
  const owner = context.owners.get(model.name);
  return `{
    name: ${literal(model.name)}, pk: ${literal(primary(model))}, keys: ${literal(keys)},
    copy_status: ${owner?.kind === 'link' && model.fields.some((field) => field.name === 'status')},
    owner: ${owner?.kind === 'direct' ? literal(owner.parent.key) : 'undefined'},
    parents: ${literal(
      parents.map((parent) => ({
        model: parent.model.name,
        alias: parent.field.name,
        key: parent.key,
        reference: parent.reference,
        optional: required(
          model.fields.find((field) => field.name === parent.key),
          parent.key,
        ).optional,
      })),
    )},
    normalised: [${normalised.map((item) => `{field:${literal(item.field)},parent:${literal(item.parent)},source:${literal(item.source)},fallback:${item.fallback}}`).join(',')}],
    inline: ${literal(inline(model))},
    children: ${literal(
      children.map((child) => ({
        model: child.model.name,
        alias: child.field.name,
        kind: child.kind,
        key: child.parent.key,
        target:
          child.kind === 'link'
            ? required(
                context
                  .parents(child.model)
                  .find(
                    (parent) => parent.field.name !== child.parent.field.name,
                  ),
                `${child.model.name}: target parent missing.`,
              ).key
            : undefined,
      })),
    )},
    unique: ${literal(
      uniques(model)
        .slice(1)
        .map((item) => ({
          fields: item.fields,
          message: `${model.name} with these ${item.fields.join(', ')} values already exists.`,
        })),
    )},
    auto: ${literal(auto)}, history: ${literal(history)},
    ${normalizer(context, model, keys, enumImports, helpers)},
    find: {
      lists: ${literal([{ field: primary(model), property: primary(model) + 's' }, ...parents.map((parent) => ({ field: parent.key, property: parent.key + 's' })), ...model.fields.filter((field) => context.enums.has(field.type) && !field.list && !ann(field, 'find_ignore') && !ann(field, 'normalise_from')).map((field) => ({ field: field.name, property: field.name }))])},
      ranges: ${literal(model.fields.filter((field) => ann(field, 'date_filter') || ann(field, 'number_filter')).map((field) => ({ field: field.name, date: field.type === 'DateTime' })))},
    },
    access: {
      find: async (tx: Prisma.TransactionClient, where: Row): Promise<Row | null> => tx.${model.name[0].toLowerCase() + model.name.slice(1)}.findUnique({where: where as Prisma.${model.name}WhereUniqueInput}),
      create: async (tx: Prisma.TransactionClient, data: Row): Promise<Row> => tx.${model.name[0].toLowerCase() + model.name.slice(1)}.create({data: data as Prisma.${model.name}UncheckedCreateInput}),
      update: async (tx: Prisma.TransactionClient, where: Row, data: Row): Promise<Row> => tx.${model.name[0].toLowerCase() + model.name.slice(1)}.update({where: where as Prisma.${model.name}WhereUniqueInput, data: data as Prisma.${model.name}UncheckedUpdateInput}),
      delete: async (tx: Prisma.TransactionClient, where: Row): Promise<Row> => tx.${model.name[0].toLowerCase() + model.name.slice(1)}.delete({where: where as Prisma.${model.name}WhereUniqueInput}),
    }
  }`;
}

/** Exported route inventory can be reused by the later documentation generator. */
export function buildEndpointInventory(
  schema: Schema,
  settings: GroupSettings,
  ts: typeof TS,
): Record<string, Endpoint[]> {
  const context = createContext(schema, ts);
  const groups = buildCodegenConfigs(schema, settings).codegenConfigs;
  return Object.fromEntries(
    Object.entries(groups).map(([key, group]) => [
      key,
      groupModels(context, group.table_name_array).flatMap((model) =>
        endpoints(context, model),
      ),
    ]),
  );
}

function groupModels(context: Context, roots: string[]): Model[] {
  const result: Model[] = [];
  const seen = new Set<string>();
  const visit = (name: string): void => {
    if (seen.has(name)) return;
    seen.add(name);
    const model = required(context.models.get(name), name);
    result.push(model);
    for (const child of context.children(model))
      if (child.kind === 'direct') visit(child.model.name);
  };
  roots.forEach(visit);
  return result;
}

function endpoints(context: Context, model: Model): Endpoint[] {
  const name = snake(model.name);
  const result: Endpoint[] = [];
  const add = (
    method: Endpoint['method'],
    route: string,
    endpoint: string,
    service: string,
    response: Endpoint['response'],
    schemaName?: string,
    dto?: string,
    params: string[] = [],
    args: string[] = schemaName ? ['dto'] : [],
  ): void => {
    result.push({
      model: model.name,
      method,
      route,
      name: endpoint,
      service,
      response,
      schema: schemaName,
      dto,
      params,
      args,
    });
  };
  add(
    'Post',
    `${name}/find`,
    `find_${name}`,
    `find_${name}`,
    'FBR',
    `Schema.${model.name}QuerySchema`,
    `Schema.${model.name}QueryDTO`,
  );
  add(
    'Post',
    name,
    `create_${name}`,
    `create_update_${name}`,
    'CUBR',
    `Schema.${model.name}Schema`,
    `Schema.${model.name}DTO`,
  );
  add(
    'Put',
    `${name}/:id`,
    `update_${name}`,
    `create_update_${name}`,
    'CUBR',
    `Schema.${model.name}Schema`,
    `Schema.${model.name}DTO`,
    ['id'],
    ['dto', 'id'],
  );
  for (const api of apis(model))
    add(
      'Put',
      `${name}/custom-update/${api.api_name.replace(new RegExp(`^update_${name}_`), '').replace(/_/g, '-')}`,
      api.api_name,
      api.api_name,
      'CUBR',
      `Schema.${pascal(api.api_name)}Schema`,
      `Schema.${pascal(api.api_name)}DTO`,
    );
  add(
    'Delete',
    `${name}/:id`,
    `delete_${name}`,
    `delete_${name}`,
    'DBR',
    undefined,
    undefined,
    ['id'],
    ['id'],
  );
  for (const prefix of inline(model)) {
    add(
      'Post',
      `${name}/${prefix}/presigned-url`,
      `generate_${prefix}_presigned_url`,
      `generate_${prefix}_presigned_url`,
      'CBR',
      'FilePresignedUrlSchema',
      'FilePresignedUrlDTO',
    );
    add(
      'Put',
      `${name}/:id/${prefix}`,
      `update_${prefix}`,
      `update_${prefix}`,
      'CUBR',
      'BaseFileSchema',
      'BaseFileDTO',
      ['id'],
      ['dto', 'id'],
    );
    add(
      'Delete',
      `${name}/:id/${prefix}`,
      `delete_${prefix}`,
      `delete_${prefix}`,
      'DBR',
      undefined,
      undefined,
      ['id'],
      ['id'],
    );
  }
  for (const child of context
    .children(model)
    .filter((item) => item.kind === 'file')) {
    const fileName = snake(child.model.name);
    add(
      'Post',
      `${name}/${fileName}/presigned-url`,
      `generate_${fileName}_presigned_url`,
      `generate_${fileName}_presigned_url`,
      'CBR',
      'FilePresignedUrlSchema',
      'FilePresignedUrlDTO',
    );
    add(
      'Post',
      `${name}/:owner_id/${fileName}`,
      `create_${fileName}`,
      `create_${fileName}`,
      'CUBR',
      `Schema.${child.model.name}Schema`,
      `Schema.${child.model.name}DTO`,
      ['owner_id'],
      ['dto', 'owner_id'],
    );
    add(
      'Delete',
      `${name}/:owner_id/${fileName}/:file_id`,
      `delete_${fileName}`,
      `delete_${fileName}`,
      'DBR',
      undefined,
      undefined,
      ['owner_id', 'file_id'],
      ['owner_id', 'file_id'],
    );
  }
  for (const cache of strings(directive(model, 'cache_apis'))) {
    const suffix = cache.endsWith('_multiple') ? 'CacheMultiple' : 'Cache';
    add(
      'Post',
      `${name}/${cache}`,
      `get_${name}_${cache}`,
      `get_${name}_${cache}`,
      'FBR',
      `Schema.${model.name}${suffix}Schema`,
      `Schema.${model.name}${suffix}DTO`,
    );
  }
  return result;
}

function controllerSource(
  group: string,
  models: Model[],
  context: Context,
  fingerprint: string,
): string {
  const inventory = models.flatMap((model) => endpoints(context, model));
  const hasFiles = inventory.some((item) =>
    item.dto?.endsWith('FilePresignedUrlDTO'),
  );
  const decorators = [
    ...new Set(
      inventory.flatMap((item) => [
        item.method,
        ...(item.schema ? ['Body'] : []),
        ...(item.params.length ? ['Param'] : []),
      ]),
    ),
  ];
  const responses = [
    ...new Set(inventory.map((item) => `ApiZod${item.response}Response`)),
  ];
  const basename = snake(group);
  return `// Generated by generate_controller_service.ts. Do not edit.
// Schema/settings SHA-256: ${fingerprint}
import { Controller, HttpCode, ${decorators.join(',')} } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import * as Schema from 'src/core_document/ZodSchemas';
import { ApiZodRequestBody, ${responses.join(',')} } from 'src/core_global_utils/swagger_utils/swagger_utils';
${hasFiles ? "import { BaseFileSchema, FilePresignedUrlSchema, type BaseFileDTO, type FilePresignedUrlDTO } from 'src/core_global_utils/zod_utils/zod_base_schema';" : ''}
import { GlobalZodValidationPipe } from 'src/core_global_utils/zod_utils/zod_validation.pipe';
import { validate_uuid } from 'src/core_global_utils/common_utils/common_utils';
import { ${group}Service } from './${basename}.service';

@ApiTags(${literal(group)})
@Controller(${literal(basename)})
export class ${group}Controller {
  constructor(private readonly service: ${group}Service) {}
${models
  .map(
    (model) =>
      `\n  // ${model.name}\n${endpoints(context, model)
        .map(
          (item) => `
  @${item.method}(${literal(item.route)})
  @HttpCode(200)
  ${item.schema ? `@ApiZodRequestBody(${literal(item.name)}, ${item.schema})` : ''}
  @ApiZod${item.response}Response(${literal(snake(model.name))})
  ${item.name}(${[...item.params.map((param) => `@Param(${literal(param)}) ${param}: string`), ...(item.schema ? [`@Body(new GlobalZodValidationPipe(${item.schema})) dto: ${item.dto}`] : [])].join(',')}): ReturnType<${group}Service[${literal(item.service)}]>${item.params.length ? ' | NonNullable<ReturnType<typeof validate_uuid>>' : ''} {
    ${
      item.params.length
        ? `const uuid_error = ${item.params.map((param) => `validate_uuid(${param}${item.params.length > 1 ? `, ${literal(param === 'owner_id' ? 'Owner ID' : 'File ID')}` : ''})`).join(' || ')};
    if (uuid_error) {
      return uuid_error;
    }`
        : ''
    }
    return this.service.${item.service}(${item.args.join(',')});
  }
`,
        )
        .join('\n')}`,
  )
  .join('\n')}
}
`;
}

const SERVICE_TYPES = String.raw`
type Row = Record<string, unknown>;
type Saved = { old_data: Row | null; result: Row; removed: StorageDeleteFile[] };
type ParentRule = { model: ModelName; alias: string; key: string; reference: string; optional: boolean };
type ChildRule = { model: ModelName; alias: string; kind: string; key: string; target?: string };
type TableRule = {
  name: ModelName; pk: string; keys: string[]; owner?: string; copy_status: boolean;
  parents: ParentRule[];
  normalised: { field: string; parent: string; source: string; fallback: unknown }[];
  inline: string[]; children: ChildRule[];
  unique: readonly UniqueRule[]; auto: readonly AutoFieldRule[]; history: readonly FieldHistoryRule[];
  normalise: (dto: Row) => Row;
  find: { lists: { field: string; property: string }[]; ranges: { field: string; date: boolean }[] };
  access: {
    find: (tx: Prisma.TransactionClient, where: Row) => Promise<Row | null>;
    create: (tx: Prisma.TransactionClient, data: Row) => Promise<Row>;
    update: (tx: Prisma.TransactionClient, where: Row, data: Row) => Promise<Row>;
    delete: (tx: Prisma.TransactionClient, where: Row) => Promise<Row>;
  };
};
type UpdateRule = { fields: string[]; on_fields: string[]; unique: { fields: string[]; key: string } };
const as_row = (value: unknown): Row => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Expected an object.');
  return value as Row;
};
const as_id = (value: unknown): string => {
  if (typeof value !== 'string' || !value) throw new BadRequestException('Missing record ID.');
  return value;
};
const message = (error: unknown): string => error instanceof Error ? error.message : String(error);
const code = (error: unknown): string => error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : '';
const pick = (value: Row, fields: readonly string[]): Row => Object.fromEntries(fields.filter((field) => Object.prototype.hasOwnProperty.call(value, field)).map((field) => [field, value[field]]));
`;

// Emitted into each service, so the deliverable requires no new application library.
const SERVICE_METHODS = String.raw`
  private table(name: ModelName): TableRule {
    const table = TABLES[name];
    if (!table) throw new BadRequestException('Model is outside this service group: ' + name);
    return table;
  }

  private async transaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.prisma.$transaction(operation, { isolationLevel: 'Serializable' });
      } catch (error: unknown) {
        if (code(error) !== 'P2034' || attempt >= 2) throw error;
      }
    }
  }

  private async find_rows(table: TableRule, dto: Row): Promise<FBR<unknown[]>> {
    try {
      const meta = getTableMeta(table.name);
      const where: Row = {};
      for (const field of table.find.lists) {
        const values = dto[field.property];
        if (Array.isArray(values)) Object.assign(where, buildIn(field.field, values));
      }
      for (const range of table.find.ranges) {
        const from = dto[range.field + '_from'];
        const to = dto[range.field + '_to'];
        const convert = (value: unknown): number | string | null => {
          if (value == null) return null;
          if (typeof value !== 'number' && typeof value !== 'string') throw new BadRequestException('Invalid filter boundary.');
          return range.date ? String(value) : Number(value);
        };
        Object.assign(where, build_range(range.field, convert(from), convert(to)));
      }
      const fields = [...meta.search_list, ...table.parents.flatMap((parent) => addPrefix(parent.alias, getTableMeta(parent.model).search_list))];
      Object.assign(where, search(fields, typeof dto.search === 'string' ? dto.search : ''));
      const query = build_find_query({ model: table.name, dto, service_where: where });
      if (Array.isArray(dto.order_by) && !dto.order_by.length) query.orders[table.name] = [...meta.order_by].sort((a, b) => a.priority - b.priority).map(({ field, direction }) => ({ field, direction }));
      const found = await execute_find_query({ prisma: this.prisma, query }) as { data: Row[]; total_count: number; take: number; skip: number; page_index: number };
      const data = await format_find_rows(found.data, query, this._format, this._timezone) as unknown[];
      return pageFBR(found.total_count, found.take, found.skip, found.page_index, data);
    } catch (error: unknown) {
      return errorFBR(message(error)) as FBR<unknown[]>;
    }
  }

  private async parent_values(tx: Prisma.TransactionClient, table: TableRule, dto: Row, data: Row, fields?: readonly string[]): Promise<void> {
    for (const parent of table.parents) {
      if (fields && !fields.includes(parent.key)) continue;
      const value = dto[parent.key];
      const rules = table.normalised.filter((rule) => rule.parent === parent.alias);
      if (!value) {
        if (!parent.optional) throw new BadRequestException(parent.model + ' is required.');
        data[parent.key] = null;
        for (const rule of rules) data[rule.field] = rule.fallback;
        continue;
      }
      const row = await this.table(parent.model).access.find(tx, { [parent.reference]: as_id(value) });
      if (!row) throw new BadRequestException(parent.model + ' was not found.');
      data[parent.key] = row[parent.reference];
      for (const rule of rules) data[rule.field] = row[rule.source] ?? rule.fallback;
    }
  }

  private child_values(child: TableRule, parent: TableRule, row: Row, target?: { table: TableRule; row: Row }): Row {
    const data: Row = {};
    for (const rule of child.normalised) {
      const source = child.parents.find((relation) => relation.alias === rule.parent);
      if (source?.model === parent.name) data[rule.field] = row[rule.source] ?? rule.fallback;
      else if (target && source?.model === target.table.name) data[rule.field] = target.row[rule.source] ?? rule.fallback;
    }
    if (child.copy_status && row.status !== undefined) data.status = row.status;
    return data;
  }

  private async file_ownership(tx: Prisma.TransactionClient, table: TableRule, dto: Row, old: Row | null): Promise<void> {
    const incoming: StorageDeleteFile[] = [];
    const exclusions: { model: ModelName; id: string; key_field: string }[] = [];
    const collect = (model: ModelName, key_field: string, value: Row, id?: string): void => {
      const provider_field = key_field === 'file_key' ? 'file_provider' : key_field.slice(0, -4) + '_file_provider';
      const type_field = key_field === 'file_key' ? 'file_type' : key_field.slice(0, -4) + '_file_type';
      const has_file = Boolean(value[key_field]);
      const has_type = value[type_field] !== undefined && value[type_field] !== FileType.NoFile;
      const has_provider = value[provider_field] !== undefined && value[provider_field] !== FileProvider.NoFileProvider;
      if ((has_file || has_type || has_provider) && !(has_file && has_type && has_provider)) throw new BadRequestException('File key, type and provider are required together.');
      if (value[key_field]) {
        incoming.push({ file_key: as_id(value[key_field]), file_provider: value[provider_field] as FileProvider });
        if (id) exclusions.push({ model, id, key_field });
      }
    };
    for (const prefix of table.inline) collect(table.name, prefix + '_key', dto, old ? as_id(old[table.pk]) : undefined);
    if (table.keys.includes('file_key')) collect(table.name, 'file_key', dto, old ? as_id(old[table.pk]) : undefined);
    for (const child of table.children.filter((rule) => rule.kind === 'file')) {
      const files = dto[child.alias.startsWith('C_') ? snake_property(child.alias.slice(2)) + 's' : child.alias];
      if (!Array.isArray(files)) continue;
      const child_table = this.table(child.model);
      for (const value of files as unknown[]) {
        const file = as_row(value);
        const id = file[child_table.pk] ? as_id(file[child_table.pk]) : undefined;
        if (id) {
          const previous = await child_table.access.find(tx, { [child_table.pk]: id });
          if (!old || !previous || previous[child.key] !== old[table.pk]) throw new BadRequestException('File does not belong to this record.');
        }
        collect(child.model, 'file_key', file, id);
      }
    }
    await validate_file_ownership(tx, incoming, exclusions);
  }

  private async sync_children(tx: Prisma.TransactionClient, table: TableRule, dto: Row, row: Row): Promise<StorageDeleteFile[]> {
    const removed: StorageDeleteFile[] = [];
    for (const child of table.children) {
      const child_table = this.table(child.model);
      if (child.kind === 'file') {
        const key = snake_property(child.model) + 's';
        removed.push(...await sync_child_files({ prisma: tx, model: child.model, parent_key: child.key, parent_id: as_id(row[table.pk]), files: dto[key] as FileInput[] | undefined, parent_data: this.child_values(child_table, table, row) }));
      } else if (child.kind === 'link') {
        const target_key = child.target;
        if (!target_key) throw new BadRequestException('Link target is missing.');
        const ids = dto[target_key + 's'];
        if (ids === undefined) continue;
        if (!Array.isArray(ids)) throw new BadRequestException('Selections must be an array.');
        const target_parent = child_table.parents.find((parent) => parent.key === target_key);
        if (!target_parent) throw new BadRequestException('Link target relation is missing.');
        const target_table = this.table(target_parent.model);
        const targets: Row[] = [];
        for (const value of ids as unknown[]) {
          const target = await target_table.access.find(tx, { [target_parent.reference]: as_id(value) });
          if (!target) throw new BadRequestException(target_parent.model + ' was not found.');
          targets.push(target);
        }
        await sync_child_links({ prisma: tx, model: child.model, parent_key: child.key, parent_id: as_id(row[table.pk]), target_key, targets, data: (target: Row): Row => this.child_values(child_table, table, row, { table: target_table, row: target }) });
      }
    }
    return removed;
  }

  private async save(table: TableRule, dto: Row, id = '', update?: UpdateRule): Promise<CUBR<unknown>> {
    let saved: Saved | null;
    try {
      saved = await this.transaction(async (tx): Promise<Saved | null> => {
        const where: Row = { [table.pk]: id };
        if (update) {
          Object.assign(where, pick(dto, update.on_fields));
          for (const field of update.unique.fields) if (dto[field] == null || dto[field] === '') throw new BadRequestException('A unique selector is required.');
          if (update.unique.fields.length > 1) where[update.unique.key] = pick(dto, update.unique.fields);
          if (!update.on_fields.includes(table.pk)) delete where[table.pk];
        }
        const old_data = id || update ? await table.access.find(tx, where) : null;
        if ((id || update) && !old_data) return null;
        if (table.owner && old_data && (!update || update.fields.includes(table.owner)) && dto[table.owner] !== old_data[table.owner]) throw new BadRequestException('The owning record cannot be changed.');
        const values = table.normalise(dto);
        const fields = update?.fields;
        const data: Row = fields ? pick(values, fields) : values;
        await this.parent_values(tx, table, dto, data, fields);
        for (const prefix of table.inline) if (!fields || fields.some((field) => field.startsWith(prefix + '_'))) Object.assign(data, inline_file_data(dto, prefix));
        await this.file_ownership(tx, table, dto, old_data);
        const final_values: Row = { ...old_data, ...data };
        const auto = await generate_auto_fields({ prisma: tx, model: table.name, data: final_values, rules: table.auto, old_data: old_data ?? undefined });
        Object.assign(data, auto, join_details_data(table.name, { ...final_values, ...auto }));
        const unique = await check_unique({ prisma: tx, model: table.name, id: old_data ? as_id(old_data[table.pk]) : '', data: { ...final_values, ...data }, rules: table.unique });
        if (!unique.status) throw new BadRequestException(unique.message);
        const result = old_data ? await table.access.update(tx, { [table.pk]: old_data[table.pk] }, data) : await table.access.create(tx, data);
        const removed = update ? [] : await this.sync_children(tx, table, dto, result);
        return { old_data, result, removed };
      });
    } catch (error: unknown) {
      if (error instanceof BadRequestException) return errorCustomCUBR(error.message, '', id) as CUBR<unknown>;
      if (code(error) === 'P2002') return errorCustomCUBR(table.name + ' with these unique values already exists.', '', id) as CUBR<unknown>;
      this.logger.error(table.name + ' create/update failed.', message(error));
      return errorCUBR(id, table.name, message(error)) as CUBR<unknown>;
    }
    if (!saved) return notFoundCUBR(table.name, id) as CUBR<unknown>;
    const errors = await this.after_save(table, saved);
    const response = successCUBR(id, table.name, saved.result, as_id(saved.result[table.pk])) as CUBR<unknown>;
    if (errors.length) { response.message += ' Some cleanup operations failed.'; response.error = errors.join(' | '); }
    return response;
  }

  private async after_save(table: TableRule, saved: Saved): Promise<string[]> {
    const errors: string[] = [];
    const { old_data, result, removed } = saved;
    // Child History: deliberately after the main transaction, matching the reference.
    if (table.history.length) {
      try {
        const extra_data: Record<string, Row> = {};
        for (const child of table.children.filter((rule) => rule.kind === 'history')) extra_data[child.model] = this.child_values(this.table(child.model), table, result);
        const history = await create_field_history({ prisma: this.prisma, model: table.name, old_data: old_data ?? undefined, new_data: result, rules: table.history, extra_data });
        if (!history.status) errors.push(history.error || history.message);
      } catch (error: unknown) { errors.push(message(error)); }
    }
    // Update Joins
    try {
      if (old_data && getTableMeta(table.name).join_fields.some((field) => old_data[field] !== result[field])) {
        const joins = await executeUpdateJoinNormaliseRaw({ prisma: this.prisma, model: table.name, id: as_id(result[table.pk]) });
        if (!joins.status) errors.push(joins.error || joins.message);
      }
    } catch (error: unknown) { errors.push(message(error)); }
    // Cache Refresh
    try { await reset_cache_rows(this.redis, table.name, [old_data, result]); }
    catch (error: unknown) { errors.push(message(error)); }
    // Storage Cleanup
    try { errors.push(...await cleanup_storage_files(this.prisma, this._storage_file, [...removed, ...removed_inline_files(table.name, old_data, result)])); }
    catch (error: unknown) { errors.push(message(error)); }
    if (errors.length) this.logger.error(table.name + ' after save: ' + errors.join(' | '));
    return errors;
  }

  private async remove(table: TableRule, id: string): Promise<DBR> {
    try {
      const row = await table.access.find(this.prisma, { [table.pk]: id });
      if (!row) return notFoundDBR(table.name);
      const result = await execute_delete_plan({ prisma: this.prisma, storage: this._storage_file, id, defined_plan: DELETE_PLANS[table.name], display_name: table.name });
      if (!result.status) return errorDBR(table.name, result.error || result.message);
      const errors: string[] = result.error ? [result.error] : [];
      for (const affected of result.affected_rows) {
        if (affected.action === 'detach') {
          for (const affected_id of affected.ids) {
            try {
              const joins = await executeUpdateJoinNormaliseRaw({ prisma: this.prisma, model: affected.model, id: affected_id });
              if (!joins.status) errors.push(joins.error || joins.message);
            } catch (error: unknown) { errors.push(message(error)); }
          }
        }
        try { await reset_cache_model(this.redis, affected.model, [], true, true); }
        catch (error: unknown) { errors.push(message(error)); }
      }
      try { await reset_cache_rows(this.redis, table.name, [row]); }
      catch (error: unknown) { errors.push(message(error)); }
      return errors.length ? customDBR(true, table.name + ' deleted. Some cleanup operations failed.', errors.join(' | ')) : successDBR(table.name);
    } catch (error: unknown) { return errorDBR(table.name, message(error)); }
  }

  private async presigned(dto: FilePresignedUrlDTO, folder: string): Promise<CBR<unknown>> {
    try {
      const parsed = FilePresignedUrlSchema.safeParse(dto);
      if (!parsed.success) return errorCBR(parsed.error.message);
      const data: unknown = await this._storage_file.generate_s3_presigned_url(parsed.data.file_name, folder, get_file_content_type(parsed.data.file_name, parsed.data.file_type));
      return successCBR('Upload URL generated successfully.', data);
    } catch (error: unknown) { return errorCBR(message(error)); }
  }

  private async inline_update(table: TableRule, prefix: string, dto: BaseFileDTO, id: string): Promise<CUBR<unknown>> {
    const parsed = BaseFileSchema.safeParse(dto);
    if (!parsed.success) return errorCustomCUBR('Validation failed.', parsed.error.message, id) as CUBR<unknown>;
    if (!parsed.data.file_key || parsed.data.file_type === FileType.NoFile || parsed.data.file_provider === FileProvider.NoFileProvider) return errorCustomCUBR('File key, type and provider are required.', '', id) as CUBR<unknown>;
    try {
      const saved = await this.transaction(async (tx): Promise<Saved | null> => {
        const old_data = await table.access.find(tx, { [table.pk]: id });
        if (!old_data) return null;
        const fields = file_data(parsed.data) as Row;
        const data = Object.fromEntries(Object.entries(fields).map(([key, value]) => [prefix + '_' + key.replace(/^file_/, key === 'file_type' || key === 'file_provider' ? 'file_' : ''), value]));
        await this.file_ownership(tx, table, data, old_data);
        const result = await table.access.update(tx, { [table.pk]: id }, data);
        return { old_data, result, removed: [] };
      });
      if (!saved) return notFoundCUBR(table.name, id) as CUBR<unknown>;
      const errors = await this.after_save(table, saved);
      const response = successCUBR(id, table.name, saved.result, id) as CUBR<unknown>;
      if (errors.length) { response.message += ' Some cleanup operations failed.'; response.error = errors.join(' | '); }
      return response;
    } catch (error: unknown) { return errorCUBR(id, table.name, message(error)) as CUBR<unknown>; }
  }

  private async inline_delete(table: TableRule, prefix: string, id: string): Promise<DBR> {
    try {
      const saved = await this.transaction(async (tx): Promise<Saved | null> => {
        const old_data = await table.access.find(tx, { [table.pk]: id });
        if (!old_data) return null;
        const result = await table.access.update(tx, { [table.pk]: id }, empty_inline_file_data(prefix));
        return { old_data, result, removed: [] };
      });
      if (!saved) return notFoundDBR(table.name);
      const errors = await this.after_save(table, saved);
      return errors.length ? customDBR(true, table.name + ' file deleted. Some cleanup operations failed.', errors.join(' | ')) : successDBR(table.name);
    } catch (error: unknown) { return errorDBR(table.name, message(error)); }
  }

  private async file_create(owner: TableRule, child: TableRule, key: string, dto: Row, owner_id: string): Promise<CUBR<unknown>> {
    if (!dto.file_key || dto.file_type === FileType.NoFile || dto.file_provider === FileProvider.NoFileProvider) return errorCustomCUBR('File key, type and provider are required.') as CUBR<unknown>;
    try {
      const saved = await this.transaction(async (tx): Promise<{ row: Row; parent: Row }> => {
        const parent = await owner.access.find(tx, { [owner.pk]: owner_id });
        if (!parent) throw new BadRequestException(owner.name + ' was not found.');
        await this.file_ownership(tx, child, dto, null);
        const data: Row = { ...child.normalise(dto), ...file_data(dto as BaseFileDTO), ...this.child_values(child, owner, parent), [key]: owner_id };
        // A file DTO may contain a PK for array synchronization; standalone creation always allocates a new PK.
        delete data[child.pk];
        const row = await child.access.create(tx, data);
        return { row, parent };
      });
      const errors: string[] = [];
      try { await reset_cache_rows(this.redis, owner.name, [saved.parent]); }
      catch (error: unknown) { errors.push(message(error)); }
      const response = successCUBR('', child.name, saved.row, as_id(saved.row[child.pk])) as CUBR<unknown>;
      if (errors.length) { response.message += ' Some cleanup operations failed.'; response.error = errors.join(' | '); }
      return response;
    } catch (error: unknown) { return errorCUBR('', child.name, message(error)) as CUBR<unknown>; }
  }

  private async file_delete(owner: TableRule, child: TableRule, key: string, owner_id: string, file_id: string): Promise<DBR> {
    try {
      const saved = await this.transaction(async (tx): Promise<{ row: Row; parent: Row } | null> => {
        const parent = await owner.access.find(tx, { [owner.pk]: owner_id });
        const row = await child.access.find(tx, { [child.pk]: file_id });
        if (!parent || !row || row[key] !== owner_id) return null;
        await child.access.delete(tx, { [child.pk]: file_id });
        return { row, parent };
      });
      if (!saved) return notFoundDBR(child.name);
      const errors: string[] = [];
      try { await reset_cache_rows(this.redis, owner.name, [saved.parent]); }
      catch (error: unknown) { errors.push(message(error)); }
      try { if (typeof saved.row.file_key === 'string' && saved.row.file_key) errors.push(...await cleanup_storage_files(this.prisma, this._storage_file, [{ file_key: saved.row.file_key, file_provider: saved.row.file_provider as FileProvider }])); }
      catch (error: unknown) { errors.push(message(error)); }
      return errors.length ? customDBR(true, child.name + ' deleted. Some cleanup operations failed.', errors.join(' | ')) : successDBR(child.name);
    } catch (error: unknown) { return errorDBR(child.name, message(error)); }
  }

  private async cached(table: TableRule, type: Parameters<typeof cache_find>[0]['type'], dto: Row): Promise<FBR<unknown[]>> {
    try { return await cache_find({ prisma: this.prisma, redis: this.redis, model: table.name, type, dto, format: this._format, timezone: this._timezone }) as FBR<unknown[]>; }
    catch (error: unknown) { return errorFBR(message(error)) as FBR<unknown[]>; }
  }
`;

function serviceSource(
  group: string,
  models: Model[],
  context: Context,
  fingerprint: string,
): string {
  // Include referenced parents, link targets and children as private access adapters,
  // never as extra public CRUD endpoints. Normalization uses Prisma relation aliases.
  const dependencies = new Set(models.map((model) => model.name));
  const visit = (model: Model): void => {
    for (const parent of context.parents(model))
      if (!dependencies.has(parent.model.name)) {
        dependencies.add(parent.model.name);
        visit(parent.model);
      }
    for (const child of context.children(model))
      if (!dependencies.has(child.model.name)) {
        dependencies.add(child.model.name);
        visit(child.model);
      }
  };
  models.forEach(visit);
  const enums = new Set<string>(['FileProvider', 'FileType']);
  const helpers = new Set<string>();
  const descriptors = [...dependencies].map((name) => {
    const model = required(context.models.get(name), name);
    return `${name}: ${descriptor(context, model, enums, helpers)}`;
  });
  const wrappers = models
    .map((model) => {
      const name = snake(model.name);
      let source = `
  // ${model.name}
  async find_${name}(dto: Schema.${model.name}QueryDTO): Promise<FBR<unknown[]>> {
    return this.find_rows(this.table(${literal(model.name)}), dto);
  }
  async create_update_${name}(dto: Schema.${model.name}DTO, id = ''): Promise<CUBR<unknown>> {
    const parsed = Schema.${model.name}Schema.safeParse(dto);
    if (!parsed.success) return errorCustomCUBR('Validation failed.', parsed.error.issues.map((issue) => issue.message).join(' | '), id) as CUBR<unknown>;
    return this.save(this.table(${literal(model.name)}), parsed.data, id);
  }
`;
      for (const api of apis(model)) {
        const selector = required(
          uniques(model).find((unique) =>
            unique.fields.every((field) => api.on_fields.includes(field)),
          ),
          `${model.name}.${api.api_name}: on_fields does not contain a unique selector.`,
        );
        source += `
  // ${model.name} - Custom Update: ${api.api_name}
  async ${api.api_name}(dto: Schema.${pascal(api.api_name)}DTO): Promise<CUBR<unknown>> {
    const parsed = Schema.${pascal(api.api_name)}Schema.safeParse(dto);
    if (!parsed.success) return errorCustomCUBR('Validation failed.', parsed.error.issues.map((issue) => issue.message).join(' | ')) as CUBR<unknown>;
    return this.save(this.table(${literal(model.name)}), parsed.data, '', ${literal({ fields: api.fields, on_fields: api.on_fields, unique: selector })});
  }
`;
      }
      source += `
  async delete_${name}(id: string): Promise<DBR> {
    return this.remove(this.table(${literal(model.name)}), id);
  }
`;
      for (const prefix of inline(model))
        source += `
  // Inline File: ${prefix}
  async generate_${prefix}_presigned_url(dto: FilePresignedUrlDTO): Promise<CBR<unknown>> { return this.presigned(dto, ${literal(name + '/' + prefix)}); }
  async update_${prefix}(dto: BaseFileDTO, id: string): Promise<CUBR<unknown>> { return this.inline_update(this.table(${literal(model.name)}), ${literal(prefix)}, dto, id); }
  async delete_${prefix}(id: string): Promise<DBR> { return this.inline_delete(this.table(${literal(model.name)}), ${literal(prefix)}, id); }
`;
      for (const child of context
        .children(model)
        .filter((item) => item.kind === 'file')) {
        const fileName = snake(child.model.name);
        source += `
  // Child File: ${child.model.name}
  async generate_${fileName}_presigned_url(dto: FilePresignedUrlDTO): Promise<CBR<unknown>> { return this.presigned(dto, ${literal(name + '/' + fileName)}); }
  async create_${fileName}(dto: Schema.${child.model.name}DTO, owner_id: string): Promise<CUBR<unknown>> {
    const parsed = Schema.${child.model.name}Schema.safeParse(dto);
    if (!parsed.success) return errorCustomCUBR('Validation failed.', parsed.error.message) as CUBR<unknown>;
    return this.file_create(this.table(${literal(model.name)}), this.table(${literal(child.model.name)}), ${literal(child.parent.key)}, parsed.data, owner_id);
  }
  async delete_${fileName}(owner_id: string, file_id: string): Promise<DBR> { return this.file_delete(this.table(${literal(model.name)}), this.table(${literal(child.model.name)}), ${literal(child.parent.key)}, owner_id, file_id); }
`;
      }
      const caches = strings(directive(model, 'cache_apis'));
      if (caches.length) source += `\n  // ${model.name} - Cache APIs\n`;
      for (const cache of caches)
        source += `
  async get_${name}_${cache}(dto: Schema.${model.name}${cache.endsWith('_multiple') ? 'CacheMultiple' : 'Cache'}DTO): Promise<FBR<unknown[]>> { return this.cached(this.table(${literal(model.name)}), ${literal(cache)}, dto); }
`;
      source += `
  async reset_cache_${name}(ids: readonly string[] = [], parents = false, childs = false): Promise<void> { await reset_cache_model(this.redis, ${literal(model.name)}, ids, parents, childs); }
`;
      return source;
    })
    .join('\n');
  return `// Generated by generate_controller_service.ts. Do not edit.
// Schema/settings SHA-256: ${fingerprint}
import { InjectRedis } from '@nestjs-modules/ioredis';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import Redis from 'ioredis';
import { PrismaPostgreDBService } from 'src/core/core_database_connection/prisma_postgre_db.service';
import { DateFormatCustomService } from 'src/core/core_date_time/date_format/date_format_custom.service';
import { TimeZoneCustomService } from 'src/core/core_date_time/time_zone/time_zone_custom.service';
import { CoreStorageFileCustomService, type StorageDeleteFile } from 'src/core/core_storage_file/core_storage_file_custom.service';
import { ${[...enums].join(',')} } from 'src/core_document/EnumsDB';
import * as Schema from 'src/core_document/ZodSchemas';
import { get_file_content_type } from 'src/core_global_utils/common_utils/common_utils';
import { format_find_rows } from 'src/core_global_utils/date_utils/date_utils';
import { sync_child_links } from 'src/core_global_utils/prisma_utils/prisma_child_utils';
import { check_unique, create_field_history, generate_auto_fields, join_details_data, type AutoFieldRule, type FieldHistoryRule, type UniqueRule } from 'src/core_global_utils/prisma_utils/prisma_create_update_utils';
import { execute_delete_plan } from 'src/core_global_utils/prisma_utils/prisma_delete_utils';
import { cleanup_storage_files, empty_inline_file_data, file_data, inline_file_data, removed_inline_files, sync_child_files, validate_file_ownership, type FileInput } from 'src/core_global_utils/prisma_utils/prisma_file_utils';
import { addPrefix, buildIn, build_find_query, build_range, execute_find_query, search } from 'src/core_global_utils/prisma_utils/prisma_find_utils';
import { executeUpdateJoinNormaliseRaw } from 'src/core_global_utils/prisma_utils/prisma_update_join_utils';
import { cache_find, reset_cache_model, reset_cache_rows } from 'src/core_global_utils/redis_utils/redis_utils';
import { type CBR, type CUBR, type DBR, type FBR, customDBR, errorCBR, errorCUBR, errorCustomCUBR, errorDBR, errorFBR, notFoundCUBR, notFoundDBR, pageFBR, successCBR, successCUBR, successDBR } from 'src/core_global_utils/response_utils/response_utils';
import { BaseFileSchema, FilePresignedUrlSchema, type BaseFileDTO, type FilePresignedUrlDTO } from 'src/core_global_utils/zod_utils/zod_base_schema';
${helpers.size ? `import { ${[...helpers].join(',')} } from 'src/core_global_utils/zod_utils/zod_data_utils';` : ''}
import { getTableMeta, type ModelName } from 'src/core_table/table_config';
import { DELETE_PLANS } from 'src/core_table/table_delete_plan';
${SERVICE_TYPES}
const snake_property = (value: string): string => value.replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

// Table Declarations
const TABLES: Partial<Record<ModelName, TableRule>> = {${descriptors.join(',\n')}};
${models.map((model) => `export const ${model.name}_SF = getTableMeta(${literal(model.name)}).search_list;`).join('\n')}

@Injectable()
export class ${group}Service {
  private readonly logger = new Logger(${group}Service.name);
  constructor(
    private readonly prisma: PrismaPostgreDBService,
    @InjectRedis() private readonly redis: Redis,
    private readonly _storage_file: CoreStorageFileCustomService,
    private readonly _format: DateFormatCustomService,
    private readonly _timezone: TimeZoneCustomService,
  ) {}
${wrappers}
${SERVICE_METHODS}
}
`;
}

/** Pure rendering except the existing pinned formatter; all paths relative to root. */
export async function renderControllerServices(
  schema: Schema,
  settings: GroupSettings,
  projectRoot: string,
  ts: typeof TS,
): Promise<Output[]> {
  const context = createContext(schema, ts);
  const groups = buildCodegenConfigs(schema, settings).codegenConfigs;
  const fingerprint = createHash('sha256')
    .update(schema.source)
    .update(JSON.stringify(settings))
    .digest('hex');
  const outputs: Output[] = [];
  for (const group of Object.values(groups)) {
    const models = groupModels(context, group.table_name_array);
    if (!models.length) continue;
    const routes = models.flatMap((model) => endpoints(context, model));
    const names = new Set<string>();
    const paths = new Set<string>();
    for (const route of routes) {
      if (names.has(route.name) || paths.has(route.method + ':' + route.route))
        throw new Error(
          `${group.file_name}: duplicate endpoint ${route.name}.`,
        );
      names.add(route.name);
      paths.add(route.method + ':' + route.route);
    }
    for (const [extension, source] of [
      [
        'controller',
        controllerSource(group.file_name, models, context, fingerprint),
      ],
      ['service', serviceSource(group.file_name, models, context, fingerprint)],
    ]) {
      outputs.push({
        path: path.resolve(
          projectRoot,
          group.code_path,
          `${snake(group.file_name)}.${extension}.ts`,
        ),
        source: await formatGeneratedTypeScript(
          removeUnusedScaffolding(source, ts),
          projectRoot,
        ),
      });
    }
  }
  return outputs;
}

/** Remove unreachable private methods and their imports for groups with no files/cache. */
function removeUnusedScaffolding(source: string, ts: typeof TS): string {
  let parsed = ts.createSourceFile(
    'generated.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const edits: { start: number; end: number; text: string }[] = [];
  const calls = (node: TS.Node): string[] => {
    const result: string[] = [];
    const visit = (item: TS.Node): void => {
      if (
        ts.isPropertyAccessExpression(item) &&
        item.expression.kind === ts.SyntaxKind.ThisKeyword
      )
        result.push(item.name.text);
      ts.forEachChild(item, visit);
    };
    visit(node);
    return result;
  };
  for (const statement of parsed.statements)
    if (ts.isClassDeclaration(statement)) {
      const methods = new Map(
        statement.members
          .filter(ts.isMethodDeclaration)
          .filter((method) => ts.isIdentifier(method.name))
          .map((method) => [(method.name as TS.Identifier).text, method]),
      );
      const reachable = new Set<string>();
      const visit = (name: string): void => {
        if (reachable.has(name)) return;
        reachable.add(name);
        const method = methods.get(name);
        if (method) calls(method).forEach(visit);
      };
      for (const [name, method] of methods)
        if (
          !method.modifiers?.some(
            (modifier) => modifier.kind === ts.SyntaxKind.PrivateKeyword,
          )
        )
          visit(name);
      for (const [name, method] of methods)
        if (!reachable.has(name))
          edits.push({
            start: method.getFullStart(),
            end: method.end,
            text: '',
          });
    }
  for (const edit of edits.sort((a, b) => b.start - a.start))
    source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
  parsed = ts.createSourceFile(
    'generated.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const used = new Set<string>();
  const visit = (node: TS.Node): void => {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isIdentifier(node)) used.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(parsed);
  const importEdits: typeof edits = [];
  for (const statement of parsed.statements)
    if (
      ts.isImportDeclaration(statement) &&
      statement.importClause &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      const clause = statement.importClause;
      const names: string[] = [];
      if (clause.name && used.has(clause.name.text))
        names.push(clause.name.text);
      if (clause.namedBindings) {
        if (ts.isNamespaceImport(clause.namedBindings)) {
          if (used.has(clause.namedBindings.name.text))
            names.push('* as ' + clause.namedBindings.name.text);
        } else {
          const values = clause.namedBindings.elements
            .filter((element) => used.has(element.name.text))
            .map((element) => element.getText(parsed));
          if (values.length) names.push('{ ' + values.join(', ') + ' }');
        }
      }
      importEdits.push({
        start: statement.getStart(parsed),
        end: statement.end,
        text: names.length
          ? `import ${clause.isTypeOnly ? 'type ' : ''}${names.join(', ')} from ${literal(statement.moduleSpecifier.text)};`
          : '',
      });
    }
  for (const edit of importEdits.sort((a, b) => b.start - a.start))
    source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
  return source;
}

function localModule<T>(root: string, name: string): T {
  for (const base of [root, path.join(root, 'prisma_scripts')]) {
    try {
      return createRequire(path.join(base, 'package.json'))(name) as T;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'MODULE_NOT_FOUND')
        throw error;
    }
  }
  throw new Error(
    `Missing project-local ${name}. Install it in the project or prisma_scripts.`,
  );
}

function staticValue(
  ts: typeof TS,
  expression: TS.Expression,
  resolve: (name: string) => unknown,
): unknown {
  if (
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isParenthesizedExpression(expression)
  )
    return staticValue(ts, expression.expression, resolve);
  if (ts.isIdentifier(expression)) return resolve(expression.text);
  if (ts.isPropertyAccessExpression(expression))
    return (
      staticValue(ts, expression.expression, resolve) as Record<string, unknown>
    )[expression.name.text];
  if (
    ts.isStringLiteral(expression) ||
    ts.isNoSubstitutionTemplateLiteral(expression)
  )
    return expression.text;
  if (ts.isArrayLiteralExpression(expression))
    return expression.elements.map((item) => staticValue(ts, item, resolve));
  if (ts.isObjectLiteralExpression(expression))
    return Object.fromEntries(
      expression.properties.map((item) => {
        if (
          !ts.isPropertyAssignment(item) ||
          (!ts.isIdentifier(item.name) && !ts.isStringLiteral(item.name))
        )
          throw new Error('Runtime configuration must use literal properties.');
        return [item.name.text, staticValue(ts, item.initializer, resolve)];
      }),
    );
  if (ts.isNumericLiteral(expression)) return Number(expression.text);
  if (expression.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (expression.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (expression.kind === ts.SyntaxKind.NullKeyword) return null;
  throw new Error('Runtime configuration must contain static literal values.');
}
async function readConstant(
  ts: typeof TS,
  file: string,
  name: string,
  external: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  return parseConstant(
    ts,
    await fs.readFile(file, 'utf8'),
    file,
    name,
    external,
  );
}
function parseConstant(
  ts: typeof TS,
  source: string,
  file: string,
  name: string,
  external: Record<string, unknown> = {},
): Record<string, unknown> {
  const parsed = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const declarations = new Map<string, TS.Expression>();
  for (const statement of parsed.statements)
    if (ts.isVariableStatement(statement))
      for (const declaration of statement.declarationList.declarations)
        if (ts.isIdentifier(declaration.name) && declaration.initializer)
          declarations.set(declaration.name.text, declaration.initializer);
  const values = new Map<string, unknown>(Object.entries(external));
  const visiting = new Set<string>();
  const resolve = (key: string): unknown => {
    if (values.has(key)) return values.get(key);
    if (visiting.has(key)) throw new Error(`${file}: cyclic constant ${key}.`);
    const expression = required(
      declarations.get(key),
      `${file}: missing static ${key}.`,
    );
    visiting.add(key);
    const value = staticValue(ts, expression, resolve);
    visiting.delete(key);
    values.set(key, value);
    return value;
  };
  return resolve(name) as Record<string, unknown>;
}

const CACHE_CONFIG_PATH = 'src/core_table/table_cache_config.ts';
const CACHE_CONFIG_IMPORT = 'src/core_table/table_cache_config';
const REDIS_UTILS_PATH = 'src/core_global_utils/redis_utils/redis_utils.ts';

/** The Prisma directives are the single source of runtime cache settings. */
export function buildPrismaCacheConfig(
  schema: Schema,
): Record<string, Record<string, string[]>> {
  const configs: Record<string, Record<string, string[]>> = {};
  for (const model of schema.models) {
    const declared = strings(directive(model, 'cache_apis'));
    if (!declared.length) continue;
    const scope = object(directive(model, 'cache_scope'));
    const selection = object(directive(model, 'cache'));
    const refresh = object(directive(model, 'cache_refresh'));
    configs[model.name] = {
      scope: strings(scope.fields),
      apis: declared,
      simple: strings(selection.simple_fields),
      count: strings(selection.child_count_list),
      data: strings(selection.child_data_list),
      parents: strings(refresh.parents),
      childs: strings(refresh.childs),
    };
  }
  return configs;
}

export async function renderPrismaCacheConfig(
  schema: Schema,
  root: string,
): Promise<string> {
  const hash = createHash('sha256').update(schema.source).digest('hex');
  return formatGeneratedTypeScript(
    `// Generated by generate_controller_service.ts. Do not edit.
// Schema SHA-256: ${hash}
import type { ModelName } from './table_config';

export type PrismaCacheConfig = {
  scope: string[];
  apis: string[];
  simple: string[];
  count: string[];
  data: string[];
  parents: string[];
  childs: string[];
};

export const PRISMA_CACHE_CONFIG: Partial<Record<ModelName, PrismaCacheConfig>> = ${literal(buildPrismaCacheConfig(schema))};
`,
    root,
  );
}

function cacheImports(
  ts: typeof TS,
  parsed: TS.SourceFile,
  root: string,
  file: string,
): string[] {
  const names: string[] = [];
  for (const statement of parsed.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    )
      continue;
    const module = statement.moduleSpecifier.text;
    const target = module.startsWith('.')
      ? path.resolve(path.dirname(file), module)
      : path.resolve(root, module);
    if (
      target !== path.resolve(root, CACHE_CONFIG_IMPORT) &&
      target !== path.resolve(root, CACHE_CONFIG_PATH)
    )
      continue;
    const bindings = statement.importClause?.namedBindings;
    if (
      !statement.importClause?.isTypeOnly &&
      bindings &&
      ts.isNamedImports(bindings)
    ) {
      for (const specifier of bindings.elements)
        if (
          !specifier.isTypeOnly &&
          (specifier.propertyName?.text ?? specifier.name.text) ===
            'PRISMA_CACHE_CONFIG'
        )
          names.push(specifier.name.text);
    }
  }
  return names;
}

/** Only replaces the static cache declaration and inserts its generated import. */
export async function wirePrismaCacheConfig(
  source: string,
  root: string,
  ts: typeof TS,
): Promise<{ source: string; lintRanges: [number, number][] }> {
  const file = path.resolve(root, REDIS_UTILS_PATH);
  let parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const imports = cacheImports(ts, parsed, root, file);
  const declarations = parsed.statements.flatMap((statement) =>
    !ts.isVariableStatement(statement)
      ? []
      : statement.declarationList.declarations.flatMap((declaration) =>
          ts.isIdentifier(declaration.name) &&
          declaration.name.text === 'CACHE_CONFIG'
            ? [{ statement, declaration }]
            : [],
        ),
  );
  if (!declarations.length && imports.includes('CACHE_CONFIG'))
    return { source, lintRanges: [] };
  if (declarations.length !== 1)
    throw new Error(
      `${REDIS_UTILS_PATH}: expected exactly one CACHE_CONFIG declaration or an import of the generated configuration.`,
    );
  const { statement, declaration } = declarations[0];
  const initial = required(
    declaration.initializer,
    'CACHE_CONFIG needs an initializer.',
  );
  let expression = initial;
  while (
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isParenthesizedExpression(expression)
  )
    expression = expression.expression;
  if (ts.isIdentifier(expression) && imports.includes(expression.text))
    return { source, lintRanges: [] };
  if (
    !ts.isObjectLiteralExpression(expression) ||
    statement.declarationList.declarations.length !== 1
  )
    throw new Error(
      `${REDIS_UTILS_PATH}: CACHE_CONFIG must be a static object. Refusing to replace custom executable configuration.`,
    );
  if (!(statement.declarationList.flags & ts.NodeFlags.Const))
    throw new Error('CACHE_CONFIG must be declared with const.');
  // Resolve name collisions without changing any existing identifier.
  const identifiers = new Set<string>();
  const visit = (node: TS.Node): void => {
    if (ts.isIdentifier(node)) identifiers.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(parsed);
  let binding = imports[0] ?? 'GENERATED_PRISMA_CACHE_CONFIG';
  while (!imports.length && identifiers.has(binding)) binding += '_DB';
  const statementText =
    source.slice(statement.getStart(parsed), initial.getStart(parsed)) +
    binding +
    source.slice(initial.end, statement.end);
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const replacement = (await formatGeneratedTypeScript(statementText, root))
    .trimEnd()
    .replace(/\n/g, newline);
  source =
    source.slice(0, statement.getStart(parsed)) +
    replacement +
    source.slice(statement.end);
  if (!imports.length) {
    const importsInFile = parsed.statements.filter(ts.isImportDeclaration);
    const at = importsInFile.length
      ? importsInFile[importsInFile.length - 1].end
      : source.charCodeAt(0) === 0xfeff
        ? 1
        : 0;
    const inserted = (
      await formatGeneratedTypeScript(
        `import { PRISMA_CACHE_CONFIG as ${binding} } from '${CACHE_CONFIG_IMPORT}';`,
        root,
      )
    )
      .trimEnd()
      .replace(/\n/g, newline);
    source =
      source.slice(0, at) +
      (at > 1 ? newline : '') +
      inserted +
      newline +
      source.slice(at);
  }
  parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const lintRanges: [number, number][] = [];
  for (const node of parsed.statements) {
    if (
      (ts.isImportDeclaration(node) &&
        ts.isStringLiteral(node.moduleSpecifier) &&
        node.moduleSpecifier.text === CACHE_CONFIG_IMPORT) ||
      (ts.isVariableStatement(node) &&
        node.declarationList.declarations.some(
          (item) =>
            ts.isIdentifier(item.name) && item.name.text === 'CACHE_CONFIG',
        ))
    ) {
      lintRanges.push([
        parsed.getLineAndCharacterOfPosition(node.getStart(parsed)).line + 1,
        parsed.getLineAndCharacterOfPosition(node.end).line + 1,
      ]);
    }
  }
  return { source, lintRanges };
}

async function cacheOutputs(
  schema: Schema,
  root: string,
  ts: typeof TS,
): Promise<Output[]> {
  const file = path.resolve(root, REDIS_UTILS_PATH);
  const original = await fs.readFile(file, 'utf8');
  const wired = await wirePrismaCacheConfig(original, root, ts);
  const outputs: Output[] = [
    {
      path: path.resolve(root, CACHE_CONFIG_PATH),
      source: await renderPrismaCacheConfig(schema, root),
    },
  ];
  if (wired.source !== original)
    outputs.push({
      path: file,
      source: wired.source,
      lintRanges: wired.lintRanges,
    });
  return outputs;
}

async function runtimeGate(
  root: string,
  schema: Schema,
  settings: GroupSettings,
  ts: typeof TS,
  outputs: Output[],
): Promise<void> {
  const expected = buildCodegenConfigs(schema, settings);
  const imported = createRequire(path.join(root, 'package.json'))(
    path.join(root, 'prisma_scripts/codegen_configs.ts'),
  ) as typeof expected;
  if (
    JSON.stringify(imported.codegenConfigs) !==
    JSON.stringify(expected.codegenConfigs)
  )
    throw new Error(
      'codegen_configs.ts is stale. Run generate_codegen_configs --force first.',
    );
  const zodFile = path.join(root, 'src/core_document/ZodSchemas.ts');
  if (
    (await fs.readFile(zodFile, 'utf8')) !==
    (await renderZodSchemas(schema, root))
  )
    throw new Error(
      'ZodSchemas.ts is stale. Run generate_zod_schemas --force first.',
    );
  const tableFile = path.join(root, 'src/core_table/table_meta_data.ts');
  const tables = await readConstant(ts, tableFile, 'MYTABLE');
  const plans = await readConstant(
    ts,
    path.join(root, 'src/core_table/table_delete_plan.ts'),
    'DELETE_PLANS',
    { MYTABLE: tables },
  );
  if (JSON.stringify(tables) !== JSON.stringify(buildTableMeta(schema)))
    throw new Error(
      'table_meta_data.ts is stale. Run generate_table_meta --force first.',
    );
  const expectedPlans = parseConstant(
    ts,
    renderDeletePlans(schema),
    'expected-delete-plans.ts',
    'DELETE_PLANS',
    { MYTABLE: tables },
  );
  if (JSON.stringify(plans) !== JSON.stringify(expectedPlans))
    throw new Error(
      'table_delete_plan.ts is stale. Run generate_delete_plan --force first.',
    );
  const wantedCache = buildPrismaCacheConfig(schema);
  const cacheFile = path.resolve(root, CACHE_CONFIG_PATH);
  const cacheSource = required(
    outputs.find((output) => output.path === cacheFile)?.source,
    'Missing generated cache configuration.',
  );
  const generatedCache = parseConstant(
    ts,
    cacheSource,
    cacheFile,
    'PRISMA_CACHE_CONFIG',
  );
  if (JSON.stringify(generatedCache) !== JSON.stringify(wantedCache))
    throw new Error(
      'Generated cache configuration does not match Prisma annotations.',
    );
  const redisFile = path.resolve(root, REDIS_UTILS_PATH);
  const redisSource =
    outputs.find((output) => output.path === redisFile)?.source ??
    (await fs.readFile(redisFile, 'utf8'));
  const cacheBindings = cacheImports(
    ts,
    ts.createSourceFile(redisFile, redisSource, ts.ScriptTarget.Latest, true),
    root,
    redisFile,
  );
  if (!cacheBindings.length)
    throw new Error(
      'The Redis utility must import the generated Prisma cache configuration.',
    );
  const external = Object.fromEntries(
    cacheBindings.map((binding) => [binding, generatedCache]),
  );
  const cache = parseConstant(
    ts,
    redisSource,
    redisFile,
    'CACHE_CONFIG',
    external,
  );
  for (const model of schema.models) {
    if (!tables[model.name] || !plans[model.name])
      throw new Error(
        `${model.name}: missing table metadata/delete plan. Regenerate them before controller/service generation.`,
      );
    const actual = tables[model.name] as Record<string, unknown>;
    if (actual.primary_key !== primary(model))
      throw new Error(`${model.name}: table metadata primary key is stale.`);
    const declared = strings(directive(model, 'cache_apis'));
    if (!declared.length) continue;
    const value = cache[model.name] as Record<string, unknown> | undefined;
    const wanted = wantedCache[model.name];
    for (const [key, values] of Object.entries(wanted))
      if (!value || JSON.stringify(value[key]) !== JSON.stringify(values))
        throw new Error(
          `${model.name}: generated CACHE_CONFIG.${key} does not match Prisma annotations.`,
        );
  }
}

async function sourceGates(
  root: string,
  outputs: Output[],
  tsconfig: string,
  eslintConfig: string | undefined,
  ts: typeof TS,
): Promise<void> {
  const config = ts.readConfigFile(tsconfig, ts.sys.readFile);
  if (config.error)
    throw new Error(
      ts.flattenDiagnosticMessageText(config.error.messageText, '\n'),
    );
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    path.dirname(tsconfig),
    undefined,
    tsconfig,
  );
  if (parsed.errors.length)
    throw new Error(
      ts.formatDiagnosticsWithColorAndContext(parsed.errors, {
        getCanonicalFileName: (file) => file,
        getCurrentDirectory: () => root,
        getNewLine: () => '\n',
      }),
    );
  const virtual = new Map(
    outputs.map((item) => [path.resolve(item.path), item.source]),
  );
  const options = {
    ...parsed.options,
    noEmit: true,
    incremental: false,
    composite: false,
  };
  const host = ts.createCompilerHost(options);
  const originalRead = host.readFile.bind(host);
  const originalExists = host.fileExists.bind(host);
  const originalDirectory = host.directoryExists?.bind(host);
  host.readFile = (file) =>
    virtual.get(path.resolve(file)) ?? originalRead(file);
  host.fileExists = (file) =>
    virtual.has(path.resolve(file)) || originalExists(file);
  host.directoryExists = (directory) =>
    outputs.some((item) =>
      item.path.startsWith(path.resolve(directory) + path.sep),
    ) || Boolean(originalDirectory?.(directory));
  host.getSourceFile = (file, languageVersion) => {
    const text = host.readFile(file);
    return text === undefined
      ? undefined
      : ts.createSourceFile(file, text, languageVersion, true);
  };
  const program = ts.createProgram(
    [...new Set([...parsed.fileNames, ...virtual.keys()])],
    options,
    host,
  );
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length)
    throw new Error(
      'Project TypeScript gate failed:\n' +
        ts.formatDiagnosticsWithColorAndContext(diagnostics, {
          getCanonicalFileName: (file) => file,
          getCurrentDirectory: () => root,
          getNewLine: () => '\n',
        }),
    );
  type LintResult = {
    errorCount: number;
    warningCount: number;
    messages: {
      severity: number;
      line?: number;
      column?: number;
      message: string;
      ruleId?: string | null;
    }[];
  };
  type ESLintInstance = {
    calculateConfigForFile: (file: string) => Promise<unknown>;
    isPathIgnored: (file: string) => Promise<boolean>;
    lintText: (
      source: string,
      options: { filePath: string; warnIgnored: boolean },
    ) => Promise<LintResult[]>;
  };
  const eslint = localModule<{
    ESLint: {
      new (options: Record<string, unknown>): ESLintInstance;
      version: string;
    };
  }>(root, 'eslint');
  if (Number(eslint.ESLint.version.split('.')[0]) < 9)
    throw new Error(
      'This generator requires ESLint >=9 with the project flat configuration.',
    );
  // Preserve the actual configured rules. Supply the in-memory TS program to typed
  // typescript-eslint rules, so NEW files are checked before they exist on disk.
  const lint = new eslint.ESLint({
    cwd: root,
    ...(eslintConfig ? { overrideConfigFile: eslintConfig } : {}),
    overrideConfig: [
      {
        files: ['**/*.ts'],
        languageOptions: {
          parserOptions: {
            programs: [program],
            project: false,
            projectService: false,
          },
        },
      },
    ],
  });
  const errors: string[] = [];
  for (const output of outputs) {
    if (
      (await lint.isPathIgnored(output.path)) ||
      !(await lint.calculateConfigForFile(output.path))
    )
      throw new Error(
        `ESLint does not cover ${path.relative(root, output.path)}. Configure it before generating.`,
      );
    for (const result of await lint.lintText(output.source, {
      filePath: output.path,
      warnIgnored: true,
    })) {
      for (const item of result.messages) {
        // Do not turn unrelated existing utility lint into a new migration task.
        // Syntax/parser failures still abort; generated files are checked in full.
        const line = item.line;
        if (
          output.lintRanges &&
          item.ruleId &&
          line !== undefined &&
          !output.lintRanges.some(([from, to]) => line >= from && line <= to)
        )
          continue;
        const text = `${path.relative(root, output.path)}:${item.line ?? 0}:${item.column ?? 0} ${item.message} (${item.ruleId ?? 'parser'})`;
        if (item.severity === 2) errors.push(text);
        else console.warn(text);
      }
    }
  }
  if (errors.length)
    throw new Error('Project ESLint gate failed:\n' + errors.join('\n'));
}

async function readExisting(file: string): Promise<string | undefined> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

async function installBatch(
  outputs: Output[],
  snapshots: Map<string, string | undefined>,
  force: boolean,
): Promise<void> {
  const staged: {
    output: Output;
    temp: string;
    backup: string;
    installed: boolean;
    backed: boolean;
  }[] = [];
  try {
    for (const output of outputs) {
      await fs.mkdir(path.dirname(output.path), { recursive: true });
      const suffix = randomUUID();
      const entry = {
        output,
        temp: output.path + '.' + suffix + '.tmp',
        backup: output.path + '.' + suffix + '.bak',
        installed: false,
        backed: false,
      };
      staged.push(entry);
      await fs.writeFile(entry.temp, output.source, {
        encoding: 'utf8',
        flag: 'wx',
      });
    }
    for (const item of staged)
      if (
        (await readExisting(item.output.path)) !==
        snapshots.get(item.output.path)
      )
        throw new Error(
          `Output changed during validation: ${item.output.path}. Run again.`,
        );
    for (const item of staged) {
      if (snapshots.get(item.output.path) !== undefined) {
        if (!force) throw new Error('Existing output requires --force.');
        await fs.rename(item.output.path, item.backup);
        item.backed = true;
      }
      // Exclusive installation also detects another process creating a missing output.
      await fs.link(item.temp, item.output.path);
      item.installed = true;
    }
  } catch (error) {
    const rollbackErrors: string[] = [];
    for (const item of staged.slice().reverse()) {
      try {
        if (item.installed) await fs.unlink(item.output.path);
        if (item.backed) await fs.rename(item.backup, item.output.path);
      } catch (rollbackError) {
        rollbackErrors.push(`${item.output.path}: ${String(rollbackError)}`);
      }
    }
    if (rollbackErrors.length)
      throw new Error(
        `Installation failed: ${String(error)}. Recovery backups retained:\n${rollbackErrors.join('\n')}`,
      );
    throw error;
  } finally {
    for (const item of staged)
      await fs.unlink(item.temp).catch((error) => {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      });
  }
  for (const item of staged) if (item.backed) await fs.unlink(item.backup);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      'Usage: npx --prefix prisma_scripts tsx prisma_scripts/generate_controller_service.ts [--force | --check] [--schema prisma/schema.prisma] [--groups prisma_scripts/codegen_groups.config.ts] [--tsconfig tsconfig.json] [--eslint-config eslint.config.mjs]',
    );
    return;
  }
  const options = new Map<string, string | boolean>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (
      ![
        '--force',
        '--check',
        '--schema',
        '--groups',
        '--tsconfig',
        '--eslint-config',
      ].includes(key) ||
      options.has(key)
    )
      throw new Error(`Unknown or repeated option ${key}.`);
    if (['--force', '--check'].includes(key)) options.set(key, true);
    else {
      const value = args[++i];
      if (!value || value.startsWith('--'))
        throw new Error(`Missing value for ${key}.`);
      options.set(key, value);
    }
  }
  if (options.has('--force') && options.has('--check'))
    throw new Error('--force and --check cannot be combined.');
  const root = process.cwd();
  const schemaPath = path.resolve(
    String(options.get('--schema') ?? 'prisma/schema.prisma'),
  );
  const groupsPath = path.resolve(
    String(
      options.get('--groups') ?? 'prisma_scripts/codegen_groups.config.ts',
    ),
  );
  const source = await fs.readFile(schemaPath, 'utf8');
  const groups = await loadCodegenGroups(groupsPath);
  const { schema, diagnostics } = validateSource(source, groups);
  const prisma = await runPrismaGate(source, schema, schemaPath);
  const report = buildReport(schema, diagnostics, schemaPath, prisma, true);
  console.log(renderConsole(report));
  if (report.status !== 'passed') {
    process.exitCode = report.status === 'failed' ? 1 : 2;
    return;
  }
  const settings = groups as GroupSettings;
  const groupIssues = validateSchema(schema, settings);
  if (groupIssues.length)
    throw new Error(groupIssues.map((item) => item.message).join('\n'));
  const ts = localModule<typeof TS>(root, 'typescript');
  const outputs = await renderControllerServices(schema, settings, root, ts);
  if (outputs.length) outputs.push(...(await cacheOutputs(schema, root, ts)));
  const seen = new Set<string>();
  for (const output of outputs) {
    const relative = path.relative(path.join(root, 'src'), output.path);
    if (relative.startsWith('..') || path.isAbsolute(relative))
      throw new Error('Generated code_path must remain inside project src/.');
    if (seen.has(output.path))
      throw new Error(`Duplicate output: ${output.path}`);
    seen.add(output.path);
    // Reject symlink destinations or symlink parent directories, including absent nested paths.
    for (
      let current = output.path;
      current !== root;
      current = path.dirname(current)
    ) {
      try {
        if ((await fs.lstat(current)).isSymbolicLink())
          throw new Error(`Symlink output path is forbidden: ${current}`);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
  }
  for (const [name, group] of Object.entries(
    buildCodegenConfigs(schema, settings).codegenConfigs,
  ))
    if (!group.table_name_array.length)
      console.log(`Skipped empty group: ${name}`);
  if (!outputs.length) {
    console.log('No controller/service groups to generate.');
    return;
  }
  const snapshots = new Map(
    await Promise.all(
      outputs.map(
        async (output) =>
          [output.path, await readExisting(output.path)] as const,
      ),
    ),
  );
  await runtimeGate(root, schema, settings, ts, outputs);
  await sourceGates(
    root,
    outputs,
    path.resolve(String(options.get('--tsconfig') ?? 'tsconfig.json')),
    options.has('--eslint-config')
      ? path.resolve(String(options.get('--eslint-config')))
      : undefined,
    ts,
  );
  console.log(`All generation gates passed for ${outputs.length} files.`);
  const changed = outputs.filter(
    (output) => snapshots.get(output.path) !== output.source,
  );
  if (options.has('--check')) {
    for (const output of changed)
      console.error(`Missing or stale: ${path.relative(root, output.path)}`);
    process.exitCode = changed.length ? 1 : 0;
    return;
  }
  if (!changed.length) {
    console.log('All controllers/services are unchanged.');
    return;
  }
  if (
    !options.has('--force') &&
    changed.some((output) => snapshots.get(output.path) !== undefined)
  ) {
    console.log('Skipped the entire batch: existing output requires --force.');
    return;
  }
  await installBatch(changed, snapshots, options.has('--force'));
  for (const output of changed)
    console.log(`Generated: ${path.relative(root, output.path)}`);
}

if (
  process.argv[1] &&
  ['generate_controller_service.ts', 'generate_controller_service.js'].includes(
    path.basename(process.argv[1]),
  )
) {
  main().catch((error: unknown) => {
    console.error(
      `GENERATION INCOMPLETE: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 2;
  });
}
