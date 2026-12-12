/// <reference types="node" />
/**
 * Generate src/core_document/ZodSchemas.ts in the approved schema style.
 * Keep validate_primsa_schema.ts and codegen_groups.config.ts in prisma_scripts/.
 * Run from the project root:
 *   npx --prefix prisma_scripts tsx prisma_scripts/generate_zod_schemas.ts --force
 * Check without writing:
 *   npx --prefix prisma_scripts tsx prisma_scripts/generate_zod_schemas.ts --check
 * Options: --schema PATH --out PATH --groups PATH [--force | --check].
 * Formatting is pinned to prettier 3.6.2, the version used for the locked output.
 * Install if needed: npm install --prefix prisma_scripts --save-dev --save-exact prettier@3.6.2
 * Uses the project's existing, version-matched @prisma/internals for validation.
 * ES2021 / CommonJS. No databases or application utilities are modified.
 * Exit: 0 success/unchanged/skip; 1 invalid schema or stale output; 2 tooling/I/O.
 * Later approved amendments apply: direct custom-update and inline-file defaults;
 * no strict(), object refinements, shape references or repeated schema headings.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import {
  ann,
  attr,
  relation,
  validateSource,
  runPrismaGate,
  buildReport,
  renderConsole,
} from './validate_primsa_schema';
import type {
  Field,
  Model,
  Schema,
  Json,
  RuleObject,
} from './validate_primsa_schema';

const OUTPUT_PATH = 'src/core_document/ZodSchemas.ts';
const FORMATTER_VERSION = '3.6.2';
const WRITE_SECTIONS = new Set([
  'Primary Field',
  'File Inline',
  'Main Field Details',
  'Other Field Details',
  'Admin Managed',
  'Metadata',
  'Relations - Parent',
  'Relations - Child',
]);
const FILE_KEYS = [
  'file_type',
  'file_url',
  'file_key',
  'file_name',
  'file_description',
  'file_size',
  'file_metadata',
  'file_provider',
] as const;
type FileKey = (typeof FILE_KEYS)[number];
type ChildKind = 'file' | 'direct' | 'link' | 'history';
type Owner = { model: Model; field: Field; kind: ChildKind };
type Property = { key: string; expression: string };
type Formatter = {
  format: (
    source: string,
    options: Record<string, unknown>,
  ) => Promise<string> | string;
};

function hasOwn(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}
function object(value: Json | undefined, context: string): RuleObject {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error(`${context} must be an object.`);
  return value;
}
function strings(value: Json | undefined, context: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string'))
    throw new Error(`${context} must be a string array.`);
  return value as string[];
}
function literal(value: Json | undefined): string {
  return value === undefined ? 'undefined' : JSON.stringify(value);
}
function pascal(value: string): string {
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}
function snake(value: string): string {
  return value
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase();
}
function label(field: Field): string {
  const value = ann(field, 'zod');
  if (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof value.label === 'string'
  )
    return value.label;
  return field.name
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

/** Pure source renderer: derives every model, property and API from Prisma. */
export function buildZodSchemas(schema: Schema): string {
  if (!schema.models.length) throw new Error('The schema has no models.');
  const models = new Map(schema.models.map((model) => [model.name, model]));
  const enums = new Map(schema.enums.map((item) => [item.name, item]));
  const sourceLines = schema.source.split(/\r?\n/);
  const helpers = new Set<string>();
  const usedEnums = new Set<string>();
  const ownership = new Map<string, Owner>();
  const exported = new Set<string>();

  for (const model of schema.models) {
    for (const field of model.fields) {
      for (const kind of ['file', 'direct', 'link', 'history'] as const) {
        if (ann(field, `generate_child_${kind}_schema`) === undefined) continue;
        if (ownership.has(field.type))
          throw new Error(`Multiple generation owners for ${field.type}.`);
        ownership.set(field.type, { model, field, kind });
      }
    }
  }

  function call(name: string, args: string[]): string {
    helpers.add(name);
    return `${name}(${args.join(', ')})`;
  }
  function enumValue(name: string, value: Json): string {
    if (typeof value !== 'string' || !enums.get(name)?.values.includes(value))
      throw new Error(
        `Unknown ${name} enum default/allowed value: ${literal(value)}.`,
      );
    usedEnums.add(name);
    return `${name}.${value}`;
  }
  function enumValues(name: string, value: Json | undefined): string {
    return `[${strings(value, `${name} values`)
      .map((item) => enumValue(name, item))
      .join(', ')}]`;
  }
  function primary(model: Model): Field {
    const field = model.fields.find((item) => attr(item, 'id'));
    if (!field) throw new Error(`${model.name} has no primary field.`);
    return field;
  }
  function parents(model: Model): Field[] {
    return model.fields.filter(
      (field) => field.name.startsWith('P_') && models.has(field.type),
    );
  }
  function uuidTable(model: Model, field: Field): string {
    const targets = parents(model).filter((parent) =>
      relation(parent).fields.includes(field.name),
    );
    if (targets.length > 1)
      throw new Error(
        `${model.name}.${field.name} has ambiguous parent relations.`,
      );
    return targets[0]?.type ?? model.name;
  }
  function scalar(model: Model, field: Field, selector = false): string {
    const annotation = ann(field, 'zod');
    const data =
      annotation === undefined
        ? undefined
        : object(annotation, `${model.name}.${field.name} @zod`);
    if (attr(field, 'db.Uuid')) {
      const required =
        selector ||
        (typeof data?.required === 'boolean' ? data.required : !field.optional);
      const args = [literal(uuidTable(model, field))];
      if (!selector) {
        if (!required)
          args.push(
            literal(
              data && hasOwn(data, 'default_value') ? data.default_value : null,
            ),
          );
        else if (
          data?.default_value !== undefined &&
          data.default_value !== null &&
          data.default_value !== ''
        )
          args.push(literal(data.default_value));
      }
      return call(
        required ? 'single_select_mandatory' : 'single_select_optional',
        args,
      );
    }
    if (field.name === 'status' && field.type === 'Status' && !data)
      return call('z_enum_optional', [
        literal('Status'),
        'Status',
        enumValue('Status', attr(field, 'default')?.args.trim() || 'Active'),
      ]);
    if (!data || typeof data.type !== 'string')
      throw new Error(
        `Missing writable @zod metadata for ${model.name}.${field.name}.`,
      );
    const required =
      selector ||
      (typeof data.required === 'boolean' ? data.required : !field.optional);
    const type = data.type;
    const args = [literal(label(field))];
    const isEnum = type === 'enum' || type === 'enum_array';
    if (isEnum) {
      usedEnums.add(field.type);
      args.push(field.type);
    }
    const hasDefault = !selector && hasOwn(data, 'default_value');
    const defaultValue = hasDefault ? data.default_value : undefined;
    args.push(
      isEnum && defaultValue !== undefined && defaultValue !== null
        ? type === 'enum_array'
          ? enumValues(field.type, defaultValue)
          : enumValue(field.type, defaultValue)
        : literal(defaultValue),
    );
    const options: RuleObject = {};
    for (const [key, value] of Object.entries(data))
      if (!['type', 'label', 'required', 'default_value', 'item'].includes(key))
        options[key] = value;
    if (type === 'enum') {
      if (hasOwn(options, 'allowed_values'))
        args.push(enumValues(field.type, options.allowed_values));
    } else if (type !== 'boolean' && type !== 'json_object')
      args.push(literal(options));
    if (type.endsWith('_array') && type !== 'json_array') {
      const item =
        data.item === undefined
          ? {}
          : object(data.item, `${model.name}.${field.name} item`);
      if (type === 'enum_array') {
        const values = Object.entries(item).map(
          ([key, value]) =>
            `${key}: ${
              key === 'allowed_values'
                ? enumValues(field.type, value)
                : key === 'default_value' && value !== null
                  ? enumValue(field.type, value)
                  : literal(value)
            }`,
        );
        args.push(`{${values.join(', ')}}`);
      } else args.push(literal(item));
    }
    return call(`z_${type}_${required ? 'mandatory' : 'optional'}`, args);
  }
  function fileValue(key: FileKey): string {
    switch (key) {
      case 'file_type':
        return call('z_enum_optional', [
          literal('File Type'),
          'FileType',
          enumValue('FileType', 'NoFile'),
        ]);
      case 'file_provider':
        return call('z_enum_optional', [
          literal('File Provider'),
          'FileProvider',
          enumValue('FileProvider', 'NoFileProvider'),
        ]);
      case 'file_size':
        return call('z_int_optional', [
          literal('File Size'),
          '0',
          '{ min_value: 0, max_value: 2147483647 }',
        ]);
      case 'file_metadata':
        return call('z_json_object_optional', [literal('File Metadata'), '{}']);
      case 'file_description':
        return call('z_string_optional', [
          literal('File Description'),
          literal(''),
          '{ max_length: 2000 }',
        ]);
      default: {
        const labels = {
          file_url: 'File URL',
          file_key: 'File Key',
          file_name: 'File Name',
        };
        return call('z_string_optional', [
          literal(labels[key]),
          literal(''),
          '{ max_length: 300 }',
        ]);
      }
    }
  }
  function inlineKey(field: Field): FileKey | undefined {
    if (field.section !== 'File Inline' || !field.subgroup) return undefined;
    const prefix = /\(([^)]+)\)$/.exec(field.subgroup)?.[1];
    if (!prefix)
      throw new Error(`Missing inline-file prefix for ${field.name}.`);
    const mapping: Record<string, FileKey> = {
      [`${prefix}_file_type`]: 'file_type',
      [`${prefix}_url`]: 'file_url',
      [`${prefix}_key`]: 'file_key',
      [`${prefix}_name`]: 'file_name',
      [`${prefix}_description`]: 'file_description',
      [`${prefix}_size`]: 'file_size',
      [`${prefix}_metadata`]: 'file_metadata',
      [`${prefix}_file_provider`]: 'file_provider',
    };
    if (!hasOwn(mapping, field.name))
      throw new Error(`Unknown inline-file field ${field.name}.`);
    return mapping[field.name];
  }
  function childProperty(model: Model, field: Field): Property | undefined {
    if (ann(field, 'generate_child_file_schema') !== undefined)
      return {
        key: snake(field.type) + 's',
        expression: `z.array(z.lazy(() => ${field.type}InputSchema)).max(100).optional()`,
      };
    if (ann(field, 'generate_child_link_schema') === undefined)
      return undefined;
    const child = models.get(field.type);
    if (!child) throw new Error(`Missing link model ${field.type}.`);
    const inverse = parents(child).filter(
      (parent) =>
        parent.type === model.name &&
        relation(parent).name === relation(field).name,
    );
    if (inverse.length !== 1)
      throw new Error(
        `Cannot resolve ${model.name}.${field.name} link ownership.`,
      );
    const targets = parents(child).filter((parent) => parent !== inverse[0]);
    if (targets.length !== 1 || relation(targets[0]).fields.length !== 1)
      throw new Error(`Cannot map ${child.name} to one selection list.`);
    const fk = relation(targets[0]).fields[0];
    return {
      key: fk.endsWith('_id') ? fk.slice(0, -3) + '_ids' : fk + 's',
      expression:
        call('multi_select_optional', [literal(targets[0].type)]) +
        '.unwrap().optional()',
    };
  }
  function exportSchema(name: string, expression: string): string {
    if (exported.has(name))
      throw new Error(`Duplicate generated schema ${name}Schema.`);
    exported.add(name);
    return `export const ${name}Schema = ${expression};\nexport type ${name}DTO = z.infer<typeof ${name}Schema>;`;
  }
  function writeSchema(model: Model): string {
    const isFile = ownership.get(model.name)?.kind === 'file';
    const properties = new Map<string, Property>();
    const keys = new Set<string>();
    for (const field of model.fields) {
      let property: Property | undefined;
      const inline = inlineKey(field);
      if (inline) property = { key: field.name, expression: fileValue(inline) };
      else if (
        (FILE_KEYS as readonly string[]).includes(field.name) &&
        field.subgroup === 'File Details'
      )
        property = {
          key: field.name,
          expression: fileValue(field.name as FileKey),
        };
      else if (models.has(field.type)) property = childProperty(model, field);
      else if (
        attr(field, 'id') ||
        ann(field, 'normalise_from') !== undefined ||
        ['CRUD Schema Ignore', 'Admin Managed'].includes(field.section)
      )
        continue;
      else if (field.section === 'Metadata' && field.name !== 'status')
        continue;
      else if (isFile && field.section === 'Relations - Parent') continue;
      else if (ann(field, 'zod') !== undefined || field.name === 'status')
        property = { key: field.name, expression: scalar(model, field) };
      if (property) {
        if (keys.has(property.key))
          throw new Error(
            `Duplicate write property ${model.name}.${property.key}.`,
          );
        keys.add(property.key);
        properties.set(field.name, property);
      }
    }
    const events: { line: number; comment?: string; property?: Property }[] =
      [];
    const allSections = new Set(model.sections.map((section) => section.name));
    let section: string | undefined;
    if (!model.end_line)
      throw new Error(`Missing closing line for ${model.name}.`);
    for (let line = model.line; line < model.end_line; line++) {
      const text = sourceLines[line - 1].trim();
      if (
        !text.startsWith('//') ||
        text.startsWith('///') ||
        /^\/\/\s*@/.test(text)
      )
        continue;
      const comment = text.slice(2).trim();
      if (allSections.has(comment)) section = comment;
      if (section && WRITE_SECTIONS.has(section))
        events.push({ line, comment });
    }
    for (const field of model.fields) {
      const property = properties.get(field.name);
      if (property) events.push({ line: field.line, property });
    }
    events.sort((a, b) => a.line - b.line);
    const lines = ['z.object({'];
    for (const event of events) {
      if (event.comment !== undefined) lines.push('', `  // ${event.comment}`);
      else if (event.property)
        lines.push(`  ${event.property.key}: ${event.property.expression},`);
    }
    lines.push('})');
    const output = [exportSchema(model.name, lines.join('\n'))];
    if (isFile) {
      output.push(
        exportSchema(
          model.name + 'Input',
          `${model.name}Schema.safeExtend({\n  // Primary Field\n  ${primary(model).name}: ${call('single_select_mandatory', [literal(model.name)])}.optional(),\n})`,
        ),
      );
    }
    return output.join('\n\n');
  }
  function customSchemas(model: Model): string[] {
    const output: string[] = [];
    for (const declaration of model.update_apis ?? []) {
      const api = object(declaration.value, `${model.name} @update_api`);
      if (typeof api.api_name !== 'string')
        throw new Error('Missing custom API name.');
      const lines = ['z.object({', '  // On Fields'];
      for (const key of strings(api.on_fields, 'on_fields')) {
        const field = model.fields.find((item) => item.name === key);
        if (!field)
          throw new Error(`Unknown custom selector ${model.name}.${key}.`);
        lines.push(`  ${key}: ${scalar(model, field, true)},`);
      }
      lines.push('', '  // Update Fields');
      for (const key of strings(api.fields, 'fields')) {
        const field = model.fields.find((item) => item.name === key);
        if (!field)
          throw new Error(`Unknown custom update field ${model.name}.${key}.`);
        lines.push(`  ${key}: ${scalar(model, field)},`);
      }
      lines.push('})');
      output.push(exportSchema(pascal(api.api_name), lines.join('\n')));
    }
    return output;
  }
  function querySchema(model: Model): string {
    const lines = [
      'BaseQuerySchema.extend({',
      '  // Primary Field',
      `  ${primary(model).name}s: ${call('multi_select_optional', [literal(model.name)])},`,
      '',
      '  // Relations - Parent',
    ];
    const parentKeys = new Set<string>();
    for (const parent of parents(model)) {
      for (const fk of relation(parent).fields) {
        if (parentKeys.has(fk))
          throw new Error(`Duplicate query FK ${model.name}.${fk}.`);
        parentKeys.add(fk);
        lines.push(
          `  ${fk}s: ${call('multi_select_optional', [literal(parent.type)])},`,
        );
      }
    }
    lines.push('', '  // Enum Filters');
    for (const field of model.fields) {
      if (
        !enums.has(field.type) ||
        field.list ||
        field.name === 'status' ||
        ann(field, 'find_ignore') !== undefined ||
        ann(field, 'normalise_from') !== undefined
      )
        continue;
      usedEnums.add(field.type);
      lines.push(
        `  ${field.name}: ${call('z_enum_array_optional', [literal(label(field)), field.type, '[]', '{ unique: true }'])},`,
      );
    }
    lines.push('', '  // Date Filters');
    for (const field of model.fields.filter(
      (item) => ann(item, 'date_filter') !== undefined,
    )) {
      const kind = ['date', 'date_time', 'time'].find(
        (item) => ann(field, item) !== undefined,
      );
      if (!kind)
        throw new Error(
          `Missing date/time kind for ${model.name}.${field.name}.`,
        );
      const data = ann(field, 'zod');
      const options: RuleObject = {};
      if (data !== undefined)
        for (const [key, value] of Object.entries(
          object(data, `${model.name}.${field.name} @zod`),
        ))
          if (key.startsWith('min_') || key.startsWith('max_'))
            options[key] = value;
      for (const suffix of ['from', 'to'])
        lines.push(
          `  ${field.name}_${suffix}: ${call(`z_${kind}_optional`, [literal(label(field) + ' ' + pascal(suffix)), 'null', literal(options)])},`,
        );
    }
    lines.push('', '  // Number Filters');
    for (const field of model.fields.filter(
      (item) => ann(item, 'number_filter') !== undefined,
    )) {
      const data = ann(field, 'zod');
      const options: RuleObject = {};
      if (data !== undefined)
        for (const [key, value] of Object.entries(
          object(data, `${model.name}.${field.name} @zod`),
        ))
          if (['min_value', 'max_value', 'coerce'].includes(key))
            options[key] = value;
      const kind = field.type === 'Int' ? 'int' : 'float';
      // A mandatory nullable bound preserves numeric 0 instead of clearing it.
      for (const suffix of ['from', 'to'])
        lines.push(
          `  ${field.name}_${suffix}: ${call(`z_${kind}_mandatory`, [literal(label(field) + ' ' + pascal(suffix)), 'undefined', literal(options)])}.nullable().prefault(null),`,
        );
    }
    lines.push('})');
    return exportSchema(model.name + 'Query', lines.join('\n'));
  }
  function cacheSchemas(model: Model): string[] {
    const apis = model.cache.find((item) => item.name === 'cache_apis')?.value;
    if (apis === undefined || !strings(apis, `${model.name} cache_apis`).length)
      return [];
    const scope = object(
      model.cache.find((item) => item.name === 'cache_scope')?.value,
      `${model.name} cache_scope`,
    );
    const output: string[] = [];
    const variants = [false];
    if (strings(apis, 'cache_apis').some((api) => api.endsWith('_multiple')))
      variants.push(true);
    for (const multiple of variants) {
      const lines = ['z.object({'];
      for (const key of strings(
        scope.fields,
        `${model.name} cache_scope fields`,
      )) {
        const field = model.fields.find((item) => item.name === key);
        if (!field || !attr(field, 'db.Uuid'))
          throw new Error(`Unsupported cache selector ${model.name}.${key}.`);
        lines.push(
          `  ${key}${multiple ? 's' : ''}: ${call(multiple ? 'multi_select_mandatory' : 'single_select_mandatory', [literal(uuidTable(model, field))])},`,
        );
      }
      lines.push(
        `  date_format_id: ${call('single_select_optional', [literal('DateFormat')])},`,
        `  time_zone_id: ${call('single_select_optional', [literal('TimeZone')])},`,
        '})',
      );
      output.push(
        exportSchema(
          model.name + (multiple ? 'CacheMultiple' : 'Cache'),
          lines.join('\n'),
        ),
      );
    }
    return output;
  }

  const body: string[] = [];
  let previousEnd = 0;
  for (const model of schema.models) {
    const above = sourceLines.slice(previousEnd, model.line - 1);
    const moduleHeadings = above
      .map((line) => /^\s*\/\/\s+(.+?)\s+Tables\s*$/.exec(line)?.[1])
      .filter((item): item is string => item !== undefined);
    for (const heading of moduleHeadings)
      body.push(
        `// ${models.has(heading) ? heading + ' Module' : heading} Schemas`,
      );
    const kind = ownership.get(model.name)?.kind;
    const blocks: string[] = [];
    if (kind !== 'link' && kind !== 'history') {
      blocks.push(
        `// ${model.name} Schemas\n${writeSchema(model)}`,
        ...customSchemas(model),
      );
    } else blocks.push(`// ${model.name} Schemas\n`);
    blocks.push(querySchema(model), ...cacheSchemas(model));
    body.push(blocks.join('\n\n'));
    previousEnd = model.end_line ?? model.line;
  }
  const enumNames = schema.enums
    .filter((item) => usedEnums.has(item.name))
    .map((item) => item.name);
  for (const name of usedEnums)
    if (!enums.has(name)) throw new Error(`Missing enum ${name}.`);
  const header = ["import { z } from 'zod';"];
  if (enumNames.length)
    header.push(`import { ${enumNames.join(', ')} } from './EnumsDB';`);
  header.push(
    "import { BaseQuerySchema } from 'src/core_global_utils/zod_utils/zod_base_schema';",
  );
  if (helpers.size)
    header.push(
      `import { ${[...helpers].sort().join(', ')} } from 'src/core_global_utils/zod_utils/zod_schema_utils';`,
    );
  header.push(
    '',
    '// Reviewed schemas for the core and vendor Prisma models.',
    '// Ordinary write fields use their annotated defaults, subject to validation.',
    '// Custom-update fields use direct helpers and their annotated defaults.',
    '// Inline-file fields use their helper defaults.',
    '// Omitted link inputs preserve existing values.',
  );
  return header.join('\n') + '\n\n' + body.join('\n\n') + '\n';
}

function loadFormatter(projectRoot: string): Formatter {
  const versions = new Set<string>();
  for (const base of [
    projectRoot,
    path.join(projectRoot, 'prisma_scripts'),
    __dirname,
  ]) {
    const localRequire = createRequire(path.join(base, 'package.json'));
    let entry: string;
    try {
      entry = localRequire.resolve('prettier');
    } catch {
      continue;
    }
    const pkg = localRequire('prettier/package.json') as { version: string };
    versions.add(pkg.version);
    if (pkg.version !== FORMATTER_VERSION) continue;
    const loaded = localRequire(entry) as Formatter;
    if (typeof loaded.format !== 'function')
      throw new Error('Unsupported Prettier module.');
    return loaded;
  }
  throw new Error(
    `Exact formatting requires prettier@${FORMATTER_VERSION}${versions.size ? `; found ${[...versions].join(', ')}` : ''}. Run: npm install --prefix prisma_scripts --save-dev --save-exact prettier@${FORMATTER_VERSION}`,
  );
}

/** Formatting ignores project/editor configuration so whitespace is deterministic. */
export async function formatGeneratedTypeScript(
  source: string,
  projectRoot = process.cwd(),
): Promise<string> {
  return loadFormatter(projectRoot).format(source, {
    parser: 'typescript',
    printWidth: 80,
    tabWidth: 2,
    useTabs: false,
    semi: true,
    singleQuote: true,
    quoteProps: 'as-needed',
    trailingComma: 'all',
    bracketSpacing: true,
    arrowParens: 'always',
    endOfLine: 'lf',
    objectWrap: 'preserve',
    experimentalTernaries: false,
    experimentalOperatorPosition: 'end',
  });
}

export async function renderZodSchemas(
  schema: Schema,
  projectRoot = process.cwd(),
): Promise<string> {
  return formatGeneratedTypeScript(buildZodSchemas(schema), projectRoot);
}

export type GeneratorTask = {
  name: string;
  output_path: string;
  render: (schema: Schema) => string | Promise<string>;
};

async function readIfExists(file: string): Promise<string | undefined> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}
async function canonicalPath(file: string): Promise<string> {
  try {
    return await fs.realpath(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      return path.resolve(file);
    throw error;
  }
}

export async function runGenerator(
  task: GeneratorTask,
  args = process.argv.slice(2),
): Promise<void> {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      `Usage: npx --prefix prisma_scripts tsx prisma_scripts/${task.name}.ts [--schema prisma/schema.prisma] [--out ${task.output_path}] [--groups prisma_scripts/codegen_groups.config.ts] [--force | --check]\nFormatting: prettier@3.6.2. Default: preserve existing output unless --force. --check compares exact bytes without writing.`,
    );
    return;
  }
  const options = new Map<string, string | boolean>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (
      !['--schema', '--out', '--groups', '--force', '--check'].includes(key) ||
      options.has(key)
    )
      throw new Error(`Unknown or repeated option ${key}.`);
    if (key === '--force' || key === '--check') options.set(key, true);
    else {
      const value = args[++i];
      if (!value || value.startsWith('--'))
        throw new Error(`Missing value for ${key}.`);
      options.set(key, value);
    }
  }
  if (options.has('--force') && options.has('--check'))
    throw new Error('--force and --check cannot be combined.');
  const schemaPath = path.resolve(
    String(options.get('--schema') ?? 'prisma/schema.prisma'),
  );
  const outputPath = path.resolve(
    String(options.get('--out') ?? task.output_path),
  );
  const groupsPath = path.resolve(
    String(
      options.get('--groups') ?? 'prisma_scripts/codegen_groups.config.ts',
    ),
  );
  const scriptPath = path.resolve(
    process.argv[1] || path.join(__dirname, `${task.name}.ts`),
  );
  const canonicalOutput = await canonicalPath(outputPath);
  const protectedFiles = [
    schemaPath,
    scriptPath,
    groupsPath,
    ...[
      'validate_primsa_schema',
      'codegen_configs',
      'codegen_groups.config',
      'generate_zod_schemas',
      'generate_codegen_configs',
      'generate_table_meta',
      'generate_enums',
      'generate_models',
      'generate_delete_plan',
      'generate_form_helpers',
    ].flatMap((name) =>
      ['ts', 'js'].map((extension) =>
        path.join(path.dirname(scriptPath), `${name}.${extension}`),
      ),
    ),
    path.resolve('src/core_table/table_config.ts'),
    path.resolve('src/core_document/EnumsDB.ts'),
    ...['Models.ts', 'ZodSchemas.ts', 'FormHelpers.ts']
      .map((name) => path.resolve('src/core_document', name))
      .filter((file) => file !== path.resolve(task.output_path)),
    path.resolve('src/core_global_utils/zod_utils/zod_schema_utils.ts'),
    path.resolve('src/core_global_utils/zod_utils/zod_base_schema.ts'),
  ];
  for (const file of protectedFiles)
    if (canonicalOutput === (await canonicalPath(file)))
      throw new Error(
        'Output must not overwrite a schema, generator, settings or application utility.',
      );
  const source = await fs.readFile(schemaPath, 'utf8');
  const localRequire = createRequire(path.join(process.cwd(), 'package.json'));
  const imported = localRequire(groupsPath) as Record<string, unknown>;
  const settings = imported.codegenGroups
    ? Object.fromEntries(
        Object.entries(imported).filter(
          ([key]) => !['default', 'module.exports'].includes(key),
        ),
      )
    : imported.default;
  if (!settings)
    throw new Error(
      'Group settings must export codegenGroups, only_documentation and include_documentation.',
    );
  const { schema, diagnostics } = validateSource(source, {
    ...(settings as Record<string, unknown>),
  });
  const prisma = await runPrismaGate(source, schema, schemaPath);
  const report = buildReport(schema, diagnostics, schemaPath, prisma, true);
  console.log(renderConsole(report));
  if (report.status !== 'passed') {
    process.exitCode = report.status === 'failed' ? 1 : 2;
    return;
  }
  // Document all models in source order; controller generation flags do not filter them.
  const rendered = await task.render(schema);
  const existing = await readIfExists(outputPath);
  if (options.has('--check')) {
    if (existing !== rendered) {
      console.error(`Generated schemas are missing or stale: ${outputPath}`);
      process.exitCode = 1;
    } else console.log(`Generated schemas are current: ${outputPath}`);
    return;
  }
  if (existing === rendered) {
    console.log(`Unchanged: ${outputPath}`);
    return;
  }
  if (existing !== undefined && !options.has('--force')) {
    console.log(
      `Skipped existing output: ${outputPath}\nUse --force to regenerate, or --check to detect stale output.`,
    );
    return;
  }
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const tempPath = outputPath + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(tempPath, rendered, { encoding: 'utf8', flag: 'wx' });
    if (options.has('--force')) await fs.rename(tempPath, outputPath);
    else await fs.link(tempPath, outputPath);
  } finally {
    await fs.unlink(tempPath).catch((error) => {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    });
  }
  console.log(
    `Generated ${task.name} for ${schema.models.length} models: ${outputPath}`,
  );
}

export async function main(args = process.argv.slice(2)): Promise<void> {
  return runGenerator(
    {
      name: 'generate_zod_schemas',
      output_path: OUTPUT_PATH,
      render: renderZodSchemas,
    },
    args,
  );
}

if (
  process.argv[1] &&
  ['generate_zod_schemas.ts', 'generate_zod_schemas.js'].includes(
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
