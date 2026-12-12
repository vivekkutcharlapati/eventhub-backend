/// <reference types="node" />
/**
 * ES2021 / CommonJS. Keep generate_zod_schemas.ts, validate_primsa_schema.ts
 * and codegen_groups.config.ts beside this script in prisma_scripts/.
 * Run from the project root:
 *   npx --prefix prisma_scripts tsx prisma_scripts/generate_form_helpers.ts --force
 * Output: src/core_document/FormHelpers.ts.
 * Every non-query schema receives new<Name>Payload and to<Name>Payload.
 * The schema generator supplies the exact DTO fields/defaults; no DTO is parsed
 * at runtime to create blank form state. Required UUIDs initialize to ''.
 * Unloaded owned child lists stay undefined in converters; loaded lists map to
 * the file input DTOs or link IDs. Multiple-cache converters accept row arrays.
 * Requires the project's TypeScript and the locked prettier@3.6.2 formatter.
 * Validates before writing. Exit: 0 success/skip; 1 invalid/stale; 2 tooling/I/O.
 */
import path from 'node:path';
import { createHash } from 'node:crypto';
import * as ts from 'typescript';
import { ann, attr, relation } from './validate_primsa_schema';
import type { Model, Schema } from './validate_primsa_schema';
import {
  buildZodSchemas,
  formatGeneratedTypeScript,
  runGenerator,
} from './generate_zod_schemas';

const OUTPUT_PATH = 'src/core_document/FormHelpers.ts';
type Kind =
  | 'write'
  | 'file_input'
  | 'custom_update'
  | 'cache'
  | 'cache_multiple';
type Definition = { name: string; model: Model; kind: Kind };
type Event = { comment: string } | { property: ts.PropertyAssignment };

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

/** Derive helpers from the same source renderer used by the locked Zod script. */
export function buildFormHelpers(schema: Schema): string {
  const source = buildZodSchemas(schema);
  const ast = ts.createSourceFile(
    'ZodSchemas.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  if (
    (ast as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] })
      .parseDiagnostics.length
  )
    throw new Error('Generated Zod declarations could not be parsed.');
  const models = new Map(schema.models.map((model) => [model.name, model]));
  const enumMap = new Map(schema.enums.map((item) => [item.name, item]));
  const definitions = new Map<string, Definition>();
  const queryNames = new Set(
    schema.models.map((model) => model.name + 'Query'),
  );
  const declarations = new Map<string, ts.VariableDeclaration>();
  const usedEnums = new Set<string>();
  const usedModels = new Set<string>();
  const usedDTOs: string[] = [];
  const functions = new Set<string>();
  const ownedKinds = new Map<string, string>();
  for (const model of schema.models)
    for (const field of model.fields)
      for (const kind of ['file', 'direct', 'link', 'history'])
        if (ann(field, `generate_child_${kind}_schema`) !== undefined)
          ownedKinds.set(field.type, kind);

  function define(name: string, model: Model, kind: Kind): void {
    if (definitions.has(name))
      throw new Error(`Ambiguous helper schema ${name}.`);
    definitions.set(name, { name, model, kind });
  }
  for (const model of schema.models) {
    const kind = ownedKinds.get(model.name);
    if (kind !== 'link' && kind !== 'history')
      define(model.name, model, 'write');
    if (kind === 'file') define(model.name + 'Input', model, 'file_input');
    const cacheApis = model.cache.find(
      (item) => item.name === 'cache_apis',
    )?.value;
    if (Array.isArray(cacheApis) && cacheApis.length) {
      define(model.name + 'Cache', model, 'cache');
      if (
        cacheApis.some(
          (api) => typeof api === 'string' && api.endsWith('_multiple'),
        )
      )
        define(model.name + 'CacheMultiple', model, 'cache_multiple');
    }
    for (const declaration of model.update_apis ?? []) {
      const api = declaration.value;
      if (
        !api ||
        typeof api !== 'object' ||
        Array.isArray(api) ||
        typeof api.api_name !== 'string'
      )
        throw new Error(`Malformed @update_api on ${model.name}.`);
      define(pascal(api.api_name), model, 'custom_update');
    }
  }
  for (const statement of ast.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations)
      if (ts.isIdentifier(declaration.name))
        declarations.set(declaration.name.text, declaration);
  }
  function comments(text: string): Event[] {
    return [...text.matchAll(/^\s*\/\/\s+([^\n]+)$/gm)].map((match) => ({
      comment: match[1].trim(),
    }));
  }
  function objectEvents(object: ts.ObjectLiteralExpression): Event[] {
    const output: Event[] = [];
    let previous = object.getStart(ast) + 1;
    for (const property of object.properties) {
      if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.name))
        throw new Error('Form fields require explicit property assignments.');
      output.push(...comments(source.slice(previous, property.getStart(ast))), {
        property,
      });
      previous = property.end;
    }
    output.push(...comments(source.slice(previous, object.end - 1)));
    return output;
  }
  const eventsCache = new Map<string, Event[]>();
  function schemaEvents(name: string): Event[] {
    const cached = eventsCache.get(name);
    if (cached) return cached;
    const declaration = declarations.get(name + 'Schema');
    const expression = declaration?.initializer;
    if (
      !expression ||
      !ts.isCallExpression(expression) ||
      !ts.isPropertyAccessExpression(expression.expression)
    )
      throw new Error(`Unsupported DTO initializer for ${name}.`);
    const object = expression.arguments.find(ts.isObjectLiteralExpression);
    if (!object) throw new Error(`Missing DTO object for ${name}.`);
    let events: Event[];
    if (expression.expression.name.text === 'object')
      events = objectEvents(object);
    else if (
      expression.expression.name.text === 'safeExtend' &&
      ts.isIdentifier(expression.expression.expression)
    ) {
      const parent = expression.expression.expression.text.replace(
        /Schema$/,
        '',
      );
      events = [...schemaEvents(parent)];
      for (const item of objectEvents(object)) {
        if (!('property' in item)) continue;
        const key = item.property.name.getText(ast);
        const existing = events.findIndex(
          (event) =>
            'property' in event && event.property.name.getText(ast) === key,
        );
        if (existing >= 0) events[existing] = item;
        else {
          const primaryIndex = events.findIndex(
            (event) => 'comment' in event && event.comment === 'Primary Field',
          );
          if (primaryIndex >= 0) events.splice(primaryIndex + 1, 0, item);
          else events.push(item);
        }
      }
    } else throw new Error(`Unsupported schema extension for ${name}.`);
    eventsCache.set(name, events);
    return events;
  }
  function helperCall(expression: ts.Expression): ts.CallExpression {
    if (!ts.isCallExpression(expression))
      throw new Error('Expected a schema helper call.');
    if (ts.isIdentifier(expression.expression)) return expression;
    if (ts.isPropertyAccessExpression(expression.expression))
      return helperCall(expression.expression.expression);
    throw new Error('Unsupported schema helper expression.');
  }
  function defaultValue(
    property: ts.PropertyAssignment,
    definition: Definition,
  ): string {
    const key = property.name.getText(ast);
    const field = definition.model.fields.find((item) => item.name === key);
    if (definition.kind === 'file_input' && field && attr(field, 'id'))
      return 'undefined';
    const call = helperCall(property.initializer);
    const helper = call.expression.getText(ast);
    const isEnum =
      helper === 'z_enum_mandatory' || helper === 'z_enum_optional';
    const isEnumArray =
      helper === 'z_enum_array_mandatory' || helper === 'z_enum_array_optional';
    const argument = call.arguments[isEnum || isEnumArray ? 2 : 1];
    const value = argument?.getText(ast);
    if (value !== undefined && value !== 'undefined') {
      function collect(node: ts.Node): void {
        if (
          ts.isPropertyAccessExpression(node) &&
          ts.isIdentifier(node.expression) &&
          enumMap.has(node.expression.text)
        )
          usedEnums.add(node.expression.text);
        ts.forEachChild(node, collect);
      }
      collect(argument);
      return value;
    }
    if (isEnum) {
      const enumName = call.arguments[1]?.getText(ast);
      const allowed = call.arguments[3];
      if (
        allowed &&
        ts.isArrayLiteralExpression(allowed) &&
        allowed.elements.length
      ) {
        if (enumName) usedEnums.add(enumName);
        return allowed.elements[0].getText(ast);
      }
      const member = enumName && enumMap.get(enumName)?.values[0];
      if (!member)
        throw new Error(
          `Missing enum initialization for ${definition.name}.${key}.`,
        );
      usedEnums.add(enumName);
      return `${enumName}.${member}`;
    }
    if (helper.startsWith('multi_select_') || helper.includes('_array_'))
      return '[]';
    if (helper.startsWith('single_select_')) return "''";
    if (helper.startsWith('z_int_') || helper.startsWith('z_float_'))
      return '0';
    if (helper.startsWith('z_boolean_')) return 'false';
    if (helper.startsWith('z_json_object_')) return '{}';
    if (/^z_(string|date|date_time|time)_/.test(helper)) return "''";
    throw new Error(
      `Unknown form initialization for ${definition.name}.${key}: ${helper}.`,
    );
  }
  function childRelation(
    definition: Definition,
    key: string,
  ):
    | { file: boolean; name: string; target: string; targetField?: string }
    | undefined {
    for (const field of definition.model.fields) {
      if (
        ann(field, 'generate_child_file_schema') !== undefined &&
        snake(field.type) + 's' === key
      )
        return { file: true, name: field.name, target: field.type };
      if (ann(field, 'generate_child_link_schema') === undefined) continue;
      const child = models.get(field.type);
      if (!child) throw new Error(`Missing link model ${field.type}.`);
      const parents = child.fields.filter(
        (parent) => parent.name.startsWith('P_') && models.has(parent.type),
      );
      const owner = parents.find(
        (parent) =>
          parent.type === definition.model.name &&
          relation(parent).name === relation(field).name,
      );
      const target = parents.filter((parent) => parent !== owner);
      if (
        !owner ||
        target.length !== 1 ||
        relation(target[0]).fields.length !== 1
      )
        throw new Error(
          `Ambiguous link payload ${definition.model.name}.${field.name}.`,
        );
      const fk = relation(target[0]).fields[0];
      if ((fk.endsWith('_id') ? fk.slice(0, -3) + '_ids' : fk + 's') === key)
        return {
          file: false,
          name: field.name,
          target: target[0].type,
          targetField: fk,
        };
    }
    return undefined;
  }
  function propertyValue(
    property: ts.PropertyAssignment,
    definition: Definition,
    convert: boolean,
  ): string {
    const key = property.name.getText(ast);
    const child = childRelation(definition, key);
    if (child) {
      if (!convert) return '[]';
      if (child.file)
        return `row.${child.name}?.map(to${child.target}InputPayload)`;
      return `row.${child.name}?.flatMap((link) => link.${child.targetField} ? [link.${child.targetField}] : [])`;
    }
    const value = defaultValue(property, definition);
    if (!convert) return value;
    if (
      definition.kind === 'cache_multiple' &&
      ['date_format_id', 'time_zone_id'].includes(key)
    )
      return value;
    if (
      definition.kind === 'cache_multiple' &&
      !definition.model.fields.some((field) => field.name === key)
    ) {
      const field = key.endsWith('s') ? key.slice(0, -1) : key;
      if (definition.model.fields.some((item) => item.name === field))
        return `[...new Set(rows.map((row) => row.${field}).filter((value): value is string => typeof value === 'string' && value.length > 0).map((value) => value.toLowerCase()))]`;
    }
    const field = definition.model.fields.find((item) => item.name === key);
    if (!field) {
      if (key === 'date_format_id' || key === 'time_zone_id')
        return definition.kind === 'cache_multiple'
          ? value
          : `typeof row.${key} === 'string' ? row.${key} : ${value}`;
      throw new Error(`No source model field for ${definition.name}.${key}.`);
    }
    const helper = helperCall(property.initializer).expression.getText(ast);
    if (field.list || helper.includes('_array_'))
      return `row.${key} == null ? ${value} : [...row.${key}]`;
    return `row.${key} ?? ${value}`;
  }
  function renderFunction(
    definition: Definition,
    events: Event[],
    convert: boolean,
  ): string {
    const name = `${convert ? 'to' : 'new'}${definition.name}Payload`;
    if (functions.has(name)) throw new Error(`Duplicate form helper ${name}.`);
    functions.add(name);
    const parameter = !convert
      ? ''
      : definition.kind === 'cache_multiple'
        ? `rows: ${definition.model.name}[]`
        : `row: ${definition.model.name}`;
    const output = [
      convert
        ? `// Convert ${definition.name} Data to API Payload`
        : `// Create New ${definition.name} Payload`,
      `export const ${name} = (${parameter}): ${definition.name}DTO => ({`,
    ];
    for (const event of events) {
      if ('comment' in event) output.push('', `  // ${event.comment}`);
      else
        output.push(
          `  ${event.property.name.getText(ast)}: ${propertyValue(event.property, definition, convert)},`,
        );
    }
    output.push('});');
    return output.join('\n');
  }

  const body: string[] = [];
  let previousModel: string | undefined;
  let count = 0;
  for (const [name] of declarations) {
    if (!name.endsWith('Schema')) continue;
    const base = name.slice(0, -6);
    if (queryNames.has(base)) continue;
    const definition = definitions.get(base);
    if (!definition)
      throw new Error(`No form mapping for exported DTO ${base}.`);
    const events = schemaEvents(base);
    usedModels.add(definition.model.name);
    usedDTOs.push(base + 'DTO');
    if (previousModel !== definition.model.name) {
      body.push(`// ${definition.model.name} Form Helpers`);
      previousModel = definition.model.name;
    }
    body.push(
      renderFunction(definition, events, false),
      renderFunction(definition, events, true),
    );
    count++;
  }
  if (!count) throw new Error('No non-query DTOs were found.');
  const header = [
    '// Generated by generate_form_helpers.ts. Do not edit.',
    `// Schema SHA-256: ${createHash('sha256').update(schema.source).digest('hex')}`,
    '// Unloaded child lists remain omitted; explicit empty lists clear them.',
    '',
  ];
  const enumNames = schema.enums
    .filter((item) => usedEnums.has(item.name))
    .map((item) => item.name);
  if (enumNames.length)
    header.push(`import { ${enumNames.join(', ')} } from './EnumsDB';`);
  header.push(
    `import type { ${schema.models
      .filter((model) => usedModels.has(model.name))
      .map((model) => model.name)
      .join(', ')} } from './Models';`,
    `import type { ${usedDTOs.join(', ')} } from './ZodSchemas';`,
  );
  return header.join('\n') + '\n\n' + body.join('\n\n') + '\n';
}

export async function renderFormHelpers(
  schema: Schema,
  projectRoot = process.cwd(),
): Promise<string> {
  return formatGeneratedTypeScript(buildFormHelpers(schema), projectRoot);
}

export async function main(args = process.argv.slice(2)): Promise<void> {
  return runGenerator(
    {
      name: 'generate_form_helpers',
      output_path: OUTPUT_PATH,
      render: renderFormHelpers,
    },
    args,
  );
}

if (
  process.argv[1] &&
  ['generate_form_helpers.ts', 'generate_form_helpers.js'].includes(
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
