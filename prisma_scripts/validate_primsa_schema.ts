/// <reference types="node" />

/**
 * validate_primsa_schema.ts — standalone read-only schema validator
 * Baseline: Prisma_Schema_Rules_v1.2.md (8 October 2026), R01-R34.
 * Compiler compatibility: ES2021 target with CommonJS modules (TypeScript 6).
 *
 * Put this file in prisma_scripts/ and run from your project root:
 *   npx --prefix prisma_scripts tsx prisma_scripts/validate_primsa_schema.ts
 *   npx --prefix prisma_scripts tsx prisma_scripts/validate_primsa_schema.ts --schema prisma/schema.prisma
 *   npx --prefix prisma_scripts tsx prisma_scripts/validate_primsa_schema.ts --groups prisma_scripts/codegen_groups.config.ts
 *   npx --prefix prisma_scripts tsx prisma_scripts/validate_primsa_schema.ts --json
 *
 * Runtime dependency: your project's @prisma/internals, matching its installed
 * Prisma version (same getDMMF API as the existing metadata script). The script
 * resolves it from the project/schema location; it does not install anything.
 * Missing/incompatible tooling is BLOCKED, never a complete validation pass.
 * Native Node TypeScript execution is also possible in an ESM Node 22.18+/24 project.
 *
 * Defaults: prisma/schema.prisma; console output only. No files/DB are modified.
 * Groups contain only code_path, documentation_path and file_name.
 * Controller/service import depth is derived from each output path.
 * Always imports trusted local prisma_scripts/codegen_groups.config.ts.
 * --groups overrides that path. Missing group settings block a complete pass.
 * Every model needs exactly one root or file/direct/link/history child owner.
 * Exit: 0 no schema errors/blocked checks; 1 errors; 2 incomplete/tooling failure.
 * Runtime decisions are reported separately from schema violations.
 *
 * Eight file fields: type, URL, key, name, description, size, metadata, provider.
 * Child field: file_provider FileProvider @default(NoFileProvider) /// @find_ignore
 * Inline field: <prefix>_file_provider (same type/default/exclusion).
 * FileType defaults to NoFile. Strings are non-null with empty defaults, size=0,
 * metadata={}. Only URL is visible. @awsKey and old key=value @zod are rejected.
 *
 * Scope: schema/annotation rules, not API authorization, transaction correctness,
 * storage operations, Redis behavior or runtime query/response tests. Does not
 * invent the unresolved choices in Appendix F. Single .prisma file in this version.
 * Custom Update APIs is mandatory after CRUD Schema Ignore and before Metadata.
 * @update_api contains exactly api_name, on_fields and fields. Custom endpoints
 * belong only to main/direct models. Runtime sparse updates remain an API check.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

function hasOwn(value: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

// TYPES

export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json };
export type Annotation = { name: string; value: Json; line: number };
export type Attribute = { name: string; args: string; line: number };
export type Field = {
  name: string;
  type: string;
  list: boolean;
  optional: boolean;
  line: number;
  section: string;
  subgroup?: string;
  attributes: Attribute[];
  annotations: Annotation[];
};
export type Model = {
  name: string;
  line: number;
  end_line?: number;
  fields: Field[];
  attributes: Attribute[];
  sections: { name: string; line: number }[];
  annotations: Annotation[];
  subsections: { name: string; line: number }[];
  cache: Annotation[];
  update_apis?: Annotation[];
};
export type Schema = {
  source: string;
  models: Model[];
  enums: { name: string; values: string[]; line: number }[];
};
export type Diagnostic = {
  rule_id: string;
  severity: 'error' | 'decision-required' | 'blocked';
  model?: string;
  field_or_relation?: string;
  line: number;
  message: string;
  suggested_change?: string;
};
export type CodegenGroupConfig = {
  code_path: string;
  documentation_path: string;
  file_name: string;
};
export type GroupSettings = {
  only_documentation: boolean;
  include_documentation: boolean;
  codegenGroups: Record<string, CodegenGroupConfig>;
};
export type RuleObject = Record<string, Json>;

// CONSTANTS

export const SECTIONS = [
  'Primary Field',
  'File Inline',
  'Main Field Details',
  'Other Field Details',
  'Admin Managed',
  'CRUD Schema Ignore',
  'Custom Update APIs',
  'Metadata',
  'Relations - Parent',
  'Relations - Child',
  'Composite Unique Constraint',
  'Indexes',
  'Cache APIs',
] as const;
export const CHILD_KINDS = [
  'file',
  'direct',
  'link',
  'history',
  'other',
] as const;
export const DELETE_PLANS = ['delete', 'restrict', 'detach'] as const;
export const CACHE_APIS = [
  'cache_simple',
  'cache',
  'cache_child_count',
  'cache_child_data',
  'cache_multiple',
  'cache_child_count_multiple',
  'cache_child_data_multiple',
] as const;
export const CASES = [
  'preserve',
  'lower',
  'upper',
  'sentence_case',
  'camel_case',
  'snake_case',
  'pascal_case',
  'title_case',
] as const;
export const ZOD_PROPERTIES: Record<string, string[]> = {
  string: ['trim', 'min_length', 'max_length', 'case'],
  int: ['min_value', 'max_value', 'coerce'],
  float: ['min_value', 'max_value', 'coerce', 'decimal_places', 'rounding'],
  boolean: [],
  enum: ['allowed_values'],
  date: ['min_date', 'max_date'],
  date_time: ['min_date_time', 'max_date_time'],
  time: ['min_time', 'max_time'],
  json_object: [],
  json_array: ['min_items', 'max_items'],
  int_array: ['min_items', 'max_items', 'unique', 'item'],
  float_array: ['min_items', 'max_items', 'unique', 'item'],
  string_array: ['min_items', 'max_items', 'unique', 'item'],
  enum_array: ['min_items', 'max_items', 'unique', 'item'],
};
export const JSON_ANNOTATIONS = [
  'zod',
  'update_api',
  'auto_generate',
  'order_by',
  'cache_scope',
  'cache',
  'cache_apis',
  'cache_refresh',
];
export const TEXT_ANNOTATIONS = [
  'codegen',
  'join_details',
  'normalise_from',
  'history_table',
];
export const FLAGS = [
  'search',
  'date_filter',
  'number_filter',
  'date',
  'date_time',
  'time',
  'find_ignore',
  'file_key',
  'join_direct',
  ...CHILD_KINDS.map((k) => `generate_child_${k}_schema`),
  ...DELETE_PLANS.map((k) => `delete_plan_${k}`),
];
export const ANNOTATIONS = [...JSON_ANNOTATIONS, ...TEXT_ANNOTATIONS, ...FLAGS];
export const CACHE_ANNOTATIONS = [
  'cache_scope',
  'cache',
  'cache_apis',
  'cache_refresh',
];

// PARSER

// Lexing is quote-aware: URLs, braces, @ signs and // inside strings are data.
export function splitComment(line: string): [string, string, number] {
  let quoted = false,
    escaped = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '/' && line[i + 1] === '/') {
      const count = line[i + 2] === '/' ? 3 : 2;
      return [line.slice(0, i).trim(), line.slice(i + count).trim(), count];
    }
  }
  return [line.trim(), '', 0];
}

export function balancedEnd(text: string, start: number): number {
  const stack: string[] = [];
  let quote = false,
    escape = false;
  const closing: Record<string, string> = { '{': '}', '[': ']', '(': ')' };
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (escape) escape = false;
      else if (c === '\\') escape = true;
      else if (c === '"') quote = false;
      continue;
    }
    if (c === '"') {
      quote = true;
      continue;
    }
    if (closing[c]) stack.push(closing[c]);
    else if (Object.values(closing).includes(c)) {
      if (stack.pop() !== c) return -1;
      if (!stack.length) return i;
    }
  }
  return -1;
}

function incompleteDeclaration(text: string): boolean {
  let depth = 0,
    quoted = false,
    escaped = false;
  for (const c of text) {
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if ('(['.includes(c)) depth++;
    else if (')]'.includes(c)) depth--;
  }
  return depth > 0 || quoted;
}

export function parseAnnotations(
  text: string,
  line: number,
  diagnostics: Diagnostic[],
): Annotation[] {
  const result: Annotation[] = [];
  let rest = text.trim();
  while (rest) {
    const match = /^@([A-Za-z_][A-Za-z0-9_]*)\b/.exec(rest);
    if (!match) {
      diagnostics.push({
        rule_id: 'R03',
        severity: 'error',
        line,
        message: `Unexpected annotation text: ${rest}`,
      });
      break;
    }
    const name = match[1];
    rest = rest.slice(match[0].length).trimStart();
    let raw = '';
    if (rest[0] === '{' || rest[0] === '[') {
      const end = balancedEnd(rest, 0);
      if (end < 0) {
        diagnostics.push({
          rule_id: 'R03',
          severity: 'error',
          line,
          message: `Unbalanced payload for @${name}.`,
        });
        break;
      }
      raw = rest.slice(0, end + 1);
      rest = rest.slice(end + 1).trimStart();
    } else {
      const next = rest.search(/(?:^|\s)@[A-Za-z_]/);
      raw = (next < 0 ? rest : rest.slice(0, next)).trim();
      rest = next < 0 ? '' : rest.slice(next).trimStart();
    }
    if (!ANNOTATIONS.includes(name))
      diagnostics.push({
        rule_id: 'R03',
        severity: 'error',
        line,
        message: `Unknown annotation @${name}.`,
      });
    if (
      !['order_by', 'find_ignore', 'update_api'].includes(name) &&
      result.some((a) => a.name === name)
    )
      diagnostics.push({
        rule_id: 'R03',
        severity: 'error',
        line,
        message: `Duplicate annotation @${name}.`,
      });
    let value: Annotation['value'] = raw || true;
    if (JSON_ANNOTATIONS.includes(name)) {
      try {
        value = JSON.parse(raw);
      } catch {
        diagnostics.push({
          rule_id: 'R03',
          severity: 'error',
          line,
          message: `@${name} requires valid JSON.`,
        });
        value = null;
      }
      for (const problem of jsonProblems(raw, value))
        diagnostics.push({
          rule_id: 'R03',
          severity: 'error',
          line,
          message: `@${name}: ${problem}`,
        });
    } else if (FLAGS.includes(name) && raw)
      diagnostics.push({
        rule_id: 'R03',
        severity: 'error',
        line,
        message: `@${name} takes no payload.`,
      });
    else if (!FLAGS.includes(name) && !raw)
      diagnostics.push({
        rule_id: 'R03',
        severity: 'error',
        line,
        message: `@${name} requires a payload.`,
      });
    result.push({ name, value, line });
  }
  return result;
}

export function parseAttributes(
  text: string,
  line: number,
  diagnostics: Diagnostic[],
): Attribute[] {
  const result: Attribute[] = [];
  let rest = text.trim();
  while (rest) {
    const match = /^(@@?)([A-Za-z_][\w.]*)/.exec(rest);
    if (!match) {
      diagnostics.push({
        rule_id: 'PSL',
        severity: 'error',
        line,
        message: `Unsupported declaration text: ${rest}`,
      });
      break;
    }
    const name = match[2];
    rest = rest.slice(match[0].length).trimStart();
    let args = '';
    if (rest.startsWith('(')) {
      const end = balancedEnd(rest, 0);
      if (end < 0) {
        diagnostics.push({
          rule_id: 'PSL',
          severity: 'error',
          line,
          message: `Unbalanced @${name} arguments.`,
        });
        break;
      }
      args = rest.slice(1, end);
      rest = rest.slice(end + 1).trimStart();
    }
    result.push({ name, args, line });
  }
  return result;
}

export function splitArgs(text: string): string[] {
  const parts: string[] = [];
  let begin = 0,
    quoted = false,
    escaped = false,
    depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') quoted = false;
      continue;
    }
    if (c === '"') quoted = true;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === ',' && depth === 0) {
      parts.push(text.slice(begin, i).trim());
      begin = i + 1;
    }
  }
  if (text.slice(begin).trim()) parts.push(text.slice(begin).trim());
  return parts;
}

export const attr = (f: { attributes: Attribute[] }, name: string) =>
  f.attributes.find((a) => a.name === name);
export const ann = (f: { annotations: Annotation[] }, name: string) =>
  f.annotations.find((a) => a.name === name)?.value;
export const namedArg = (args: string, name: string) =>
  splitArgs(args)
    .find((s) => s.startsWith(`${name}:`))
    ?.slice(name.length + 1)
    .trim();
export const fieldList = (raw?: string): string[] =>
  raw?.startsWith('[') && raw.endsWith(']')
    ? splitArgs(raw.slice(1, -1)).map((s) => s.replace(/\(.*\)$/, '').trim())
    : [];
export const constraintFields = (a: Attribute) =>
  fieldList(splitArgs(a.args)[0]);
export function relation(f: Field) {
  const a = attr(f, 'relation');
  const first = a && splitArgs(a.args)[0];
  let name: string | undefined;
  try {
    if (first?.startsWith('"')) name = JSON.parse(first);
  } catch {
    /* The Prisma gate reports malformed native arguments. */
  }
  return {
    name,
    fields: fieldList(namedArg(a?.args ?? '', 'fields')),
    references: fieldList(namedArg(a?.args ?? '', 'references')),
    on_delete: namedArg(a?.args ?? '', 'onDelete'),
  };
}
/** Exact scalar suffix comes from the FK, not a guessed English transformation of the purpose. */
export function relationScalarSuffix(
  field: Field,
  parentPrimaryKey: string,
): string | undefined {
  const r = relation(field);
  if (r.fields.length !== 1) return undefined;
  if (field.name === `P_${field.type}`)
    return r.fields[0] === parentPrimaryKey ? '' : undefined;
  if (!new RegExp(`^P_${field.type}_[A-Z][A-Za-z0-9]*$`).test(field.name))
    return undefined;
  const prefix = `${parentPrimaryKey}_`;
  if (!r.fields[0].startsWith(prefix)) return undefined;
  const suffix = r.fields[0].slice(prefix.length);
  return /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(suffix) ? suffix : undefined;
}

export type OrderByEntry = {
  field: string;
  priority: number;
  direction: 'asc' | 'desc';
};
/** Call only after validation. Paths on parent declarations are relative to that parent. */
export function modelOrderBy(model: Model, schema: Schema): OrderByEntry[] {
  const modelNames = new Set(schema.models.map((m) => m.name));
  const entries: OrderByEntry[] = [];
  for (const field of model.fields)
    for (const annotation of field.annotations.filter(
      (a) => a.name === 'order_by',
    )) {
      const rule = annotation.value as RuleObject;
      entries.push({
        field: modelNames.has(field.type)
          ? `${field.name}.${rule.field}`
          : String(rule.field),
        priority: Number(rule.priority),
        direction: rule.direction as 'asc' | 'desc',
      });
    }
  entries.sort((a, b) => a.priority - b.priority);
  if (!entries.length)
    entries.push({ field: 'added_date_time', priority: 1, direction: 'asc' });
  const pk = model.fields.find((f) => attr(f, 'id'))!.name;
  if (!entries.some((e) => e.field === pk)) {
    const priority = entries[entries.length - 1].priority + 1;
    if (!Number.isSafeInteger(priority))
      throw new Error(
        `${model.name}: no safe priority remains for the primary-key tie-breaker.`,
      );
    entries.push({ field: pk, priority, direction: 'asc' });
  }
  return entries;
}

export function databaseName(f: {
  name: string;
  attributes: Attribute[];
}): string {
  const value = attr(f, 'map')?.args;
  if (value === undefined) return f.name;
  const parsed: unknown = JSON.parse(value);
  if (typeof parsed !== 'string' || !parsed)
    throw new Error('@map/@@map must contain a nonempty quoted string.');
  return parsed;
}

export function parseSchema(source: string): {
  schema: Schema;
  diagnostics: Diagnostic[];
} {
  const schema: Schema = { source, models: [], enums: [] };
  const diagnostics: Diagnostic[] = [];
  const lines = source.replace(/^\uFEFF/, '').split(/\r?\n/);
  let current: Model | undefined,
    enumeration: Schema['enums'][number] | undefined;
  let section = '',
    subgroup: string | undefined,
    config = false;
  const fail = (line: number, message: string, rule_id = 'PSL') =>
    diagnostics.push({
      rule_id,
      severity: 'error',
      model: current?.name,
      line,
      message,
    });
  for (let i = 0; i < lines.length; i++) {
    const line = i + 1;
    let [code, comment, slash] = splitComment(lines[i]);
    if (!current && !enumeration && !config) {
      if (!code) {
        if (comment.startsWith('@'))
          fail(
            line,
            'Annotations must be attached to a declaration or the designated Custom Update APIs/Cache APIs section.',
            'R03',
          );
        continue;
      }
      const start =
        /^(model|enum|generator|datasource)\s+([A-Za-z_][\w]*)\s*\{$/.exec(
          code,
        );
      if (!start) {
        fail(
          line,
          'Expected a multiline model, enum, generator or datasource declaration.',
        );
        continue;
      }
      if (start[1] === 'model') {
        current = {
          name: start[2],
          line,
          fields: [],
          attributes: [],
          sections: [],
          subsections: [],
          annotations: [],
          cache: [],
          update_apis: [],
        };
        schema.models.push(current);
        section = '';
        subgroup = undefined;
        if (comment.startsWith('@')) {
          if (slash !== 3)
            fail(line, 'Model annotations require inline ///.', 'R03');
          current.annotations = parseAnnotations(comment, line, diagnostics);
        }
      } else if (start[1] === 'enum') {
        enumeration = { name: start[2], values: [], line };
        schema.enums.push(enumeration);
      } else config = true;
      continue;
    }
    if (config) {
      if (code === '}') config = false;
      continue;
    }
    if (code === '}') {
      if (current) current.end_line = line;
      current = undefined;
      enumeration = undefined;
      continue;
    }
    if (/^(model|enum|datasource|generator)\s+\w+\s*\{/.test(code)) {
      fail(
        line,
        'Unclosed previous declaration; recovering at the next declaration.',
      );
      if (current) current.end_line = line - 1;
      current = undefined;
      enumeration = undefined;
      i--;
      continue;
    }
    if (enumeration) {
      if (!code) continue;
      if (/^@@map\(".*"\)$/.test(code)) continue;
      const value = /^([A-Za-z_][\w]*)(?:\s+@map\("(?:[^"\\]|\\.)*"\))?$/.exec(
        code,
      );
      if (!value) fail(line, 'Unsupported enum declaration.');
      else enumeration.values.push(value[1]);
      if (comment.startsWith('@'))
        fail(line, 'Custom enum annotations are not supported.', 'R03');
      continue;
    }
    if (!current) continue;
    if (!code) {
      if ((SECTIONS as readonly string[]).includes(comment)) {
        if (comment === 'Custom Update APIs' && slash !== 2)
          fail(line, 'Custom Update APIs section must use //.', 'R02');
        current.sections.push({ name: comment, line });
        section = comment;
        subgroup = undefined;
      } else if (/^(File Inline|Other Field Details) - /.test(comment)) {
        if (!comment.startsWith(`${section} - `))
          fail(line, 'Subsection is outside its base section.', 'R02');
        subgroup = comment;
        current.subsections.push({ name: comment, line });
      } else if (comment === 'File Details') {
        if (!['Main Field Details', 'Other Field Details'].includes(section))
          fail(
            line,
            'File Details must be inside Main Field Details or Other Field Details.',
            'R02',
          );
        subgroup = comment;
      } else if (comment.startsWith('@')) {
        const annotations = parseAnnotations(comment, line, diagnostics);
        for (const annotation of annotations) {
          if (annotation.name === 'update_api') {
            if (section !== 'Custom Update APIs' || slash !== 2)
              fail(
                line,
                '@update_api must use standalone // inside Custom Update APIs.',
                'R34',
              );
            (current.update_apis ??= []).push(annotation);
          } else {
            if (
              section !== 'Cache APIs' ||
              slash !== 2 ||
              !CACHE_ANNOTATIONS.includes(annotation.name)
            )
              fail(
                line,
                'Standalone cache directives require // inside Cache APIs; @update_api requires Custom Update APIs.',
                'R03',
              );
            current.cache.push(annotation);
          }
        }
      }
      continue;
    }
    if (section === 'Custom Update APIs')
      fail(
        line,
        'Custom Update APIs contains annotation comments only, not fields or native attributes.',
        'R34',
      );
    // A native attribute may span lines. Custom annotations still belong to the final declaration line.
    while (incompleteDeclaration(code) && i + 1 < lines.length) {
      const peek = splitComment(lines[i + 1]);
      if (
        peek[0] === '}' ||
        /^(model|enum|datasource|generator)\s/.test(peek[0]) ||
        (SECTIONS as readonly string[]).includes(peek[1])
      )
        break;
      if (comment.startsWith('@'))
        fail(
          line,
          'Put annotations at the end of the complete declaration.',
          'R03',
        );
      const next = splitComment(lines[++i]);
      code += ` ${next[0]}`;
      comment = next[1];
      slash = next[2];
    }
    if (code.startsWith('@@')) {
      current.attributes.push(...parseAttributes(code, line, diagnostics));
      if (comment.startsWith('@'))
        fail(
          line,
          'Custom annotations do not belong on model constraints.',
          'R03',
        );
      continue;
    }
    const match =
      /^([A-Za-z_][\w]*)\s+([A-Za-z_][\w]*)(\[\]|\?)?(?:\s+(.*))?$/.exec(code);
    if (!match) {
      fail(line, `Unsupported field declaration: ${code}`);
      continue;
    }
    const annotations = comment.startsWith('@')
      ? parseAnnotations(comment, line, diagnostics)
      : [];
    if (annotations.length && slash !== 3)
      fail(line, 'Field annotations require inline ///.', 'R03');
    current.fields.push({
      name: match[1],
      type: match[2],
      list: match[3] === '[]',
      optional: match[3] === '?',
      section,
      subgroup,
      line,
      attributes: parseAttributes(match[4] ?? '', line, diagnostics),
      annotations,
    });
  }
  if (current || enumeration || config)
    fail(lines.length, 'Unclosed declaration.');
  if (current) current.end_line = lines.length;
  if (!schema.models.length) fail(1, 'No models found.');
  return { schema, diagnostics };
}

function jsonProblems(raw: string, value: unknown): string[] {
  const errors: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === 'number' && !Number.isFinite(v))
      errors.push('JSON numbers must be finite.');
    if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
  };
  walk(value);
  // JSON.parse accepts duplicate object keys; schema annotations must not silently overwrite them.
  const tokens =
    raw.match(/"(?:[^"\\]|\\.)*"|[{}\[\]:,]|[^\s{}\[\]:,]+/g) ?? [];
  const stack: (Set<string> | null)[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === '{') stack.push(new Set());
    else if (token === '[') stack.push(null);
    else if (token === '}' || token === ']') stack.pop();
    else if (
      token.startsWith('"') &&
      tokens[i + 1] === ':' &&
      stack[stack.length - 1]
    ) {
      try {
        const key = JSON.parse(token) as string;
        const keys = stack[stack.length - 1]!;
        if (keys.has(key)) errors.push(`Duplicate JSON property ${key}.`);
        keys.add(key);
      } catch {
        /* The primary JSON parser reports invalid JSON. */
      }
    }
  }
  return errors;
}

// VALIDATION METADATA

export const isObject = (v: unknown): v is RuleObject =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
export const strings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');
export const duplicates = (v: readonly unknown[]) =>
  new Set(v).size !== v.length;
export function literalDefault(field: Field): {
  present: boolean;
  value?: Json;
} {
  const raw = attr(field, 'default')?.args;
  if (
    raw === undefined ||
    /^(uuid|now|autoincrement|dbgenerated|cuid|ulid)\(/.test(raw)
  )
    return { present: false };
  try {
    const value = JSON.parse(raw);
    return {
      present: true,
      value:
        field.type === 'Json' && typeof value === 'string'
          ? JSON.parse(value)
          : value,
    };
  } catch {
    if (/^\w+$/.test(raw)) return { present: true, value: raw };
    if (/^\[.*\]$/.test(raw))
      return {
        present: true,
        value: raw
          .slice(1, -1)
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
      };
    return { present: false };
  }
}
export function stringCase(value: string, mode: Json | undefined): string {
  const words = value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .split(/[\s_-]+/u)
    .filter(Boolean)
    .map((s) => s.toLowerCase());
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  switch (mode) {
    case 'lower':
      return value.toLowerCase();
    case 'upper':
      return value.toUpperCase();
    case 'sentence_case':
      return value.toLowerCase().replace(/\p{L}/u, (c) => c.toUpperCase());
    case 'snake_case':
      return words.join('_');
    case 'camel_case':
      return words.map((s, i) => (i ? cap(s) : s)).join('');
    case 'pascal_case':
      return words.map(cap).join('');
    case 'title_case':
      return words.map(cap).join(' ');
    default:
      return value;
  }
}
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
function validTime(value: string): boolean {
  return /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/.test(value);
}
function validInstant(value: string): boolean {
  const match =
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?)(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
      value,
    );
  return (
    !!match &&
    validDate(match[1]) &&
    validTime(match[2]) &&
    Number.isFinite(Date.parse(value))
  );
}
export function zodTypes(field: Field, schema: Schema): string[] {
  if (schema.models.some((m) => m.name === field.type)) return [];
  const base = schema.enums.some((e) => e.name === field.type)
    ? ['enum']
    : ((
        {
          String: ['string'],
          Int: ['int'],
          Float: ['float'],
          Boolean: ['boolean'],
          DateTime: ['date', 'date_time', 'time'],
          Json: ['json_object', 'json_array'],
        } as Record<string, string[]>
      )[field.type] ?? []);
  return field.list
    ? base
        .filter((x) => ['string', 'int', 'float', 'enum'].includes(x))
        .map((x) => `${x}_array`)
    : base;
}
type Finding = { message: string; decision?: boolean };
export function validateZod(
  field: Field,
  raw: unknown,
  schema: Schema,
): Finding[] {
  const findings: Finding[] = [];
  const fail = (message: string, decision = false) =>
    findings.push({ message, decision });
  if (!isObject(raw)) return [{ message: '@zod requires a JSON object.' }];
  const type = raw.type;
  if (typeof type !== 'string' || !hasOwn(ZOD_PROPERTIES, type))
    return [{ message: `Unsupported @zod.type ${String(type)}.` }];
  if (!zodTypes(field, schema).includes(type))
    fail(
      `@zod.type ${type} does not match ${field.type}${field.list ? '[]' : ''}.`,
    );
  if (typeof raw.required !== 'boolean')
    fail('@zod.required must be a boolean.');
  if (
    raw.label !== undefined &&
    (typeof raw.label !== 'string' || !raw.label.trim())
  )
    fail('label must be a nonempty string.');
  const enumValues = schema.enums.find((e) => e.name === field.type)?.values;
  const checkProperties = (obj: RuleObject, kind: string, nested: boolean) => {
    const allowed = [
      ...(nested
        ? ['default_value']
        : ['type', 'label', 'required', 'default_value']),
      ...ZOD_PROPERTIES[kind],
    ];
    for (const key of Object.keys(obj))
      if (!allowed.includes(key))
        fail(`${nested ? 'item.' : ''}${key} is not allowed for ${kind}.`);
    for (const key of ['trim', 'coerce', 'unique'])
      if (obj[key] !== undefined && typeof obj[key] !== 'boolean')
        fail(`${key} must be boolean.`);
    for (const key of [
      'min_length',
      'max_length',
      'min_items',
      'max_items',
      'decimal_places',
    ]) {
      if (
        obj[key] !== undefined &&
        (typeof obj[key] !== 'number' ||
          !Number.isSafeInteger(obj[key]) ||
          obj[key] < 0)
      )
        fail(`${key} must be a nonnegative safe integer.`);
    }
    for (const key of ['min_value', 'max_value']) {
      if (
        obj[key] !== undefined &&
        (typeof obj[key] !== 'number' ||
          !Number.isFinite(obj[key]) ||
          (kind === 'int' && !Number.isInteger(obj[key])))
      )
        fail(`${key} must be ${kind === 'int' ? 'an integer' : 'finite'}.`);
      const intMin = attr(field, 'db.SmallInt') ? -32768 : -2147483648;
      const intMax = attr(field, 'db.SmallInt') ? 32767 : 2147483647;
      if (
        kind === 'int' &&
        typeof obj[key] === 'number' &&
        (obj[key] < intMin || obj[key] > intMax)
      )
        fail(
          `${key} exceeds the PostgreSQL integer storage bounds ${intMin}..${intMax}.`,
        );
    }
    for (const [a, b] of [
      ['min_length', 'max_length'],
      ['min_items', 'max_items'],
      ['min_value', 'max_value'],
    ]) {
      if (
        typeof obj[a] === 'number' &&
        typeof obj[b] === 'number' &&
        obj[a] > obj[b]
      )
        fail(`${a} cannot exceed ${b}.`);
    }
    if (
      obj.case !== undefined &&
      !(CASES as readonly unknown[]).includes(obj.case)
    )
      fail(`Unknown case ${String(obj.case)}.`);
    if (
      obj.rounding !== undefined &&
      !['round', 'reject'].includes(String(obj.rounding))
    )
      fail('rounding must be round or reject.');
    if (obj.decimal_places !== undefined && obj.rounding === undefined)
      fail(
        'decimal_places needs an explicit rounding decision: round or reject.',
        true,
      );
    if (obj.rounding !== undefined && obj.decimal_places === undefined)
      fail('rounding requires decimal_places.');
    if (
      obj.allowed_values !== undefined &&
      (!strings(obj.allowed_values) ||
        duplicates(obj.allowed_values) ||
        obj.allowed_values.some((v) => !enumValues?.includes(v)))
    )
      fail('allowed_values must be a unique subset of the declared enum.');
    const dateValidator = (
      { date: validDate, date_time: validInstant, time: validTime } as Record<
        string,
        (v: string) => boolean
      >
    )[kind];
    if (dateValidator) {
      for (const key of [`min_${kind}`, `max_${kind}`])
        if (
          obj[key] !== undefined &&
          (typeof obj[key] !== 'string' || !dateValidator(obj[key]))
        )
          fail(`${key} is not a valid ${kind} bound.`);
      const low = obj[`min_${kind}`],
        high = obj[`max_${kind}`];
      const compare = (x: string) => (kind === 'date_time' ? Date.parse(x) : x);
      if (
        typeof low === 'string' &&
        typeof high === 'string' &&
        compare(low) > compare(high)
      )
        fail(`min_${kind} cannot exceed max_${kind}.`);
    }
  };
  checkProperties(raw, type, false);
  if (
    type.endsWith('_array') &&
    type !== 'json_array' &&
    raw.item !== undefined
  ) {
    if (!isObject(raw.item)) fail('item must be an object.');
    else {
      const itemType = type.slice(0, -6);
      checkProperties(raw.item, itemType, true);
      if (hasOwn(raw.item, 'default_value')) {
        const error = defaultError(
          raw.item.default_value,
          itemType,
          raw.item,
          enumValues,
        );
        if (error) fail(`item.default_value is invalid: ${error}`);
      }
    }
  }
  if (
    attr(field, 'db.Uuid') &&
    raw.case !== undefined &&
    raw.case !== 'preserve'
  )
    fail('UUID identifiers must not use case conversion.');
  const varchar = Number(attr(field, 'db.VarChar')?.args);
  if (varchar && typeof raw.max_length === 'number' && raw.max_length > varchar)
    fail('max_length exceeds @db.VarChar capacity.');
  if (raw.default_value === null && !field.optional)
    fail('default_value null requires nullable Prisma storage.');
  const fallback = hasOwn(raw, 'default_value')
    ? { present: true, value: raw.default_value }
    : literalDefault(field);
  if (raw.required === false && fallback.present && fallback.value !== null) {
    const error = defaultError(fallback.value, type, raw, enumValues);
    if (error) fail(`Optional create default is invalid: ${error}`);
  }
  const dbDefault = literalDefault(field);
  if (
    dbDefault.present &&
    typeof dbDefault.value === 'string' &&
    varchar &&
    [...dbDefault.value].length > varchar
  )
    fail('Prisma literal default exceeds @db.VarChar capacity.');
  if (
    raw.required === false &&
    typeof fallback.value === 'string' &&
    type === 'string' &&
    varchar &&
    [...stringCase(raw.trim ? fallback.value.trim() : fallback.value, raw.case)]
      .length > varchar
  )
    fail('Optional create default exceeds @db.VarChar capacity.');
  if (
    raw.required === false &&
    typeof fallback.value === 'number' &&
    attr(field, 'db.SmallInt') &&
    (fallback.value < -32768 || fallback.value > 32767)
  )
    fail('Optional create default exceeds @db.SmallInt capacity.');
  return findings;
}

// Static default checks only. Request normalization will be implemented in the Zod runtime stage.
function defaultError(
  value: Json | undefined,
  type: string,
  rule: RuleObject,
  enums?: string[],
): string | undefined {
  if (type.endsWith('_array') && type !== 'json_array') {
    if (!Array.isArray(value)) return 'expected an array';
    if (
      (typeof rule.min_items === 'number' && value.length < rule.min_items) ||
      (typeof rule.max_items === 'number' && value.length > rule.max_items)
    )
      return 'array length is outside bounds';
    const item = isObject(rule.item) ? rule.item : {};
    const base = type.slice(0, -6);
    for (const v of value) {
      const error = defaultError(v, base, item, enums);
      if (error) return error;
    }
    const normalized = value.map((v) =>
      typeof v === 'string' && base === 'string'
        ? stringCase(item.trim ? v.trim() : v, item.case)
        : v,
    );
    if (rule.unique && duplicates(normalized))
      return 'duplicate array values after normalization';
    return;
  }
  if (type === 'string') {
    if (typeof value !== 'string') return 'expected a string';
    const s = stringCase(rule.trim ? value.trim() : value, rule.case);
    if (
      (typeof rule.min_length === 'number' && s.length < rule.min_length) ||
      (typeof rule.max_length === 'number' && s.length > rule.max_length)
    )
      return 'string length is outside bounds';
  } else if (type === 'int' || type === 'float') {
    if (typeof value !== 'number' || !Number.isFinite(value))
      return 'expected a finite number';
    if (
      type === 'int' &&
      (!Number.isInteger(value) || value < -2147483648 || value > 2147483647)
    )
      return 'expected a PostgreSQL Int';
    if (
      type === 'float' &&
      typeof rule.decimal_places === 'number' &&
      rule.rounding === 'round' &&
      rule.decimal_places >= 0 &&
      rule.decimal_places <= 100
    )
      value = Number(value.toFixed(rule.decimal_places));
    if (
      (typeof rule.min_value === 'number' && value < rule.min_value) ||
      (typeof rule.max_value === 'number' && value > rule.max_value)
    )
      return 'number is outside bounds';
    if (
      type === 'float' &&
      typeof rule.decimal_places === 'number' &&
      rule.rounding === 'reject' &&
      rule.decimal_places <= 100 &&
      Number(value.toFixed(rule.decimal_places)) !== value
    )
      return 'too many decimal places';
  } else if (type === 'boolean') {
    if (typeof value !== 'boolean') return 'expected a boolean';
  } else if (type === 'enum') {
    if (
      typeof value !== 'string' ||
      !enums?.includes(value) ||
      (strings(rule.allowed_values) && !rule.allowed_values.includes(value))
    )
      return 'value is outside the declared enum restriction';
  } else if (type === 'json_object') {
    if (!isObject(value)) return 'expected a JSON object';
  } else if (type === 'json_array') {
    if (!Array.isArray(value)) return 'expected a JSON array';
    if (
      (typeof rule.min_items === 'number' && value.length < rule.min_items) ||
      (typeof rule.max_items === 'number' && value.length > rule.max_items)
    )
      return 'JSON array length is outside bounds';
  } else {
    const check = (
      { date: validDate, date_time: validInstant, time: validTime } as Record<
        string,
        (v: string) => boolean
      >
    )[type];
    if (check && (typeof value !== 'string' || !check(value)))
      return `expected a valid ${type}`;
    if (typeof value === 'string') {
      const compare = (x: string) => (type === 'date_time' ? Date.parse(x) : x);
      const lo = rule[`min_${type}`],
        hi = rule[`max_${type}`];
      if (
        (typeof lo === 'string' && compare(value) < compare(lo)) ||
        (typeof hi === 'string' && compare(value) > compare(hi))
      )
        return 'date/time is outside bounds';
    }
  }
}

// VALIDATE

export function validateSchema(
  schema: Schema,
  settings?: unknown,
): Diagnostic[] {
  const out: Diagnostic[] = [];
  const emit = (
    rule_id: string,
    message: string,
    model?: Model,
    field?: Field,
    severity: Diagnostic['severity'] = 'error',
    line?: number,
  ) =>
    out.push({
      rule_id,
      severity,
      model: model?.name,
      field_or_relation: field?.name,
      line: line ?? field?.line ?? model?.line ?? 0,
      message,
    });
  const models = new Map(schema.models.map((m) => [m.name, m]));
  const enums = new Map(schema.enums.map((e) => [e.name, e]));
  const object = (
    raw: unknown,
    keys: string[],
    required: string[],
    rule: string,
    m?: Model,
    f?: Field,
  ): raw is RuleObject => {
    if (!isObject(raw)) {
      emit(rule, 'Annotation/configuration must be an object.', m, f);
      return false;
    }
    for (const key of Object.keys(raw))
      if (!keys.includes(key)) emit(rule, `Unsupported property ${key}.`, m, f);
    for (const key of required)
      if (!hasOwn(raw, key)) emit(rule, `Missing property ${key}.`, m, f);
    return true;
  };
  const stringArray = (
    raw: unknown,
    rule: string,
    name: string,
    m: Model,
    f?: Field,
  ): raw is string[] => {
    if (!strings(raw) || duplicates(raw) || raw.some((s) => !s)) {
      emit(rule, `${name} must be an array of unique, nonempty strings.`, m, f);
      return false;
    }
    return true;
  };
  const knownField = (m: Model, name: string) =>
    m.fields.find((f) => f.name === name);
  const isScalar = (f: Field) => !models.has(f.type);
  const isFileModel = (m: Model) =>
    (m.fields.some((f) => f.name === 'file_key') &&
      m.fields.some((f) => f.name === 'file_url')) ||
    schema.models.some((p) =>
      p.fields.some(
        (c) => c.type === m.name && ann(c, 'generate_child_file_schema'),
      ),
    );
  const uniqueSets = (m: Model) => [
    ...m.fields
      .filter((f) => attr(f, 'id') || attr(f, 'unique'))
      .map((f) => [f.name]),
    ...m.attributes.filter((a) => a.name === 'unique').map(constraintFields),
  ];
  const sameSet = (a: string[], b: string[]) =>
    a.length === b.length && a.every((v, i) => v === b[i]);
  const ownerEdges: { parent: Model; field: Field }[] = [];
  const names = [
    ...schema.models.map((m) => m.name),
    ...schema.enums.map((e) => e.name),
  ];
  if (duplicates(names)) emit('PSL', 'Duplicate model/enum names.');
  for (const e of schema.enums) {
    if (!e.values.length || duplicates(e.values))
      emit(
        'PSL',
        `Enum ${e.name} must have unique values.`,
        undefined,
        undefined,
        'error',
        e.line,
      );
  }
  let groups: Record<string, unknown> = {};
  if (
    settings !== undefined &&
    object(
      settings,
      ['codegenGroups', 'only_documentation', 'include_documentation'],
      ['codegenGroups', 'only_documentation', 'include_documentation'],
      'R29',
    )
  ) {
    if (
      typeof settings.only_documentation !== 'boolean' ||
      typeof settings.include_documentation !== 'boolean'
    )
      emit('R29', 'Documentation controls must be booleans.');
    if (!isObject(settings.codegenGroups))
      emit('R29', 'codegenGroups must be an object.');
    else groups = settings.codegenGroups;
  }
  const groupNames: string[] = [];
  for (const [key, g] of Object.entries(groups)) {
    if (!/^[a-z][a-z0-9_]*$/.test(key))
      emit('R29', `Group key ${key} must be snake_case.`);
    if (
      !object(
        g,
        ['code_path', 'documentation_path', 'file_name'],
        ['code_path', 'documentation_path', 'file_name'],
        'R29',
      )
    )
      continue;
    if (
      typeof g.file_name !== 'string' ||
      !/^[A-Z][A-Za-z0-9]*$/.test(g.file_name)
    )
      emit('R29', `${key}.file_name must be PascalCase.`);
    else groupNames.push(g.file_name);
    for (const p of ['code_path', 'documentation_path'])
      if (typeof g[p] !== 'string' || !g[p].trim())
        emit('R29', `${key}.${p} must be a nonempty path.`);
  }
  if (duplicates(groupNames))
    emit('R29', 'Group file_name values must be unique.');

  for (const m of schema.models) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(m.name))
      emit('R01', 'Model name must be PascalCase.', m);
    if (duplicates(m.fields.map((f) => f.name)))
      emit('PSL', 'Duplicate field names.', m);
    for (const expected of SECTIONS) {
      const matching = m.sections.filter((s) => s.name === expected);
      if (!matching.length)
        emit('R02', `Missing required section // ${expected}.`, m);
      if (matching.length > 1)
        emit(
          'R02',
          `Repeated base section // ${expected}.`,
          m,
          undefined,
          'error',
          matching[1].line,
        );
    }
    const actualOrder = m.sections.map((s) =>
      SECTIONS.indexOf(s.name as (typeof SECTIONS)[number]),
    );
    if (actualOrder.some((n, i) => i > 0 && n < actualOrder[i - 1]))
      emit(
        'R02',
        'Base sections are out of the required order; Cache APIs must be last.',
        m,
      );
    for (const a of m.annotations)
      if (a.name !== 'codegen')
        emit('R03', `@${a.name} is not a model-opening annotation.`, m);
    const group = ann(m, 'codegen');
    if (
      group !== undefined &&
      (typeof group !== 'string' ||
        !/^[A-Z][A-Za-z0-9]*$/.test(group) ||
        (settings !== undefined && !groupNames.includes(group)))
    )
      emit('R29', `Unknown codegen file_name ${String(group)}.`, m);
    const pk = m.fields.filter((f) => attr(f, 'id'));
    if (pk.length !== 1)
      emit('R05', 'Exactly one UUID-v7 scalar primary key is required.', m);
    else if (
      pk[0].type !== 'String' ||
      pk[0].list ||
      pk[0].optional ||
      !attr(pk[0], 'db.Uuid') ||
      attr(pk[0], 'default')?.args.replace(/\s/g, '') !== 'uuid(7)' ||
      pk[0].section !== 'Primary Field'
    )
      emit(
        'R05',
        'Primary key must be String @id @default(uuid(7)) @db.Uuid in Primary Field.',
        m,
        pk[0],
      );
    const priorities: number[] = [];
    const orderPaths: string[] = [];
    for (const f of m.fields) {
      const scalar = isScalar(f);
      const zod = ann(f, 'zod');
      if (!(SECTIONS as readonly string[]).includes(f.section))
        emit('R02', 'Field must appear under a required section.', m, f);
      if (
        [
          'Indexes',
          'Composite Unique Constraint',
          'Cache APIs',
          'Custom Update APIs',
        ].includes(f.section)
      )
        emit(
          'R02',
          'Fields cannot be declared in constraint/index/cache/custom API sections.',
          m,
          f,
        );
      if (scalar && !/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(f.name))
        emit('R01', 'Scalar field must be snake_case.', m, f);
      if (scalar && !zodTypes(f, schema).length)
        emit(
          'R04',
          `Unsupported scalar type ${f.type}${f.list ? '[]' : ''}.`,
          m,
          f,
        );
      if (f.section === 'Primary Field' && !attr(f, 'id'))
        emit('R05', 'Only the primary key belongs in Primary Field.', m, f);
      if (attr(f, 'relation') && scalar)
        emit('R12', '@relation belongs on a model relation field.', m, f);
      for (const a of f.annotations) {
        if (a.name === 'update_api')
          emit(
            'R34',
            '@update_api must be a standalone // declaration inside Custom Update APIs.',
            m,
            f,
          );
        if (a.name === 'codegen' || CACHE_ANNOTATIONS.includes(a.name))
          emit('R03', `@${a.name} cannot appear on a field.`, m, f);
        if (
          scalar &&
          (a.name.startsWith('generate_child_') ||
            a.name.startsWith('delete_plan_'))
        )
          emit('R03', `@${a.name} requires a child relation.`, m, f);
        if (
          !scalar &&
          a.name !== 'order_by' &&
          !a.name.startsWith('generate_child_') &&
          !a.name.startsWith('delete_plan_')
        )
          emit('R03', `@${a.name} requires a scalar field.`, m, f);
      }
      const native = [
        'id',
        'default',
        'unique',
        'map',
        'updatedAt',
        'relation',
        'db.Uuid',
        'db.VarChar',
        'db.Text',
        'db.Char',
        'db.Citext',
        'db.Inet',
        'db.Xml',
        'db.Oid',
        'db.Integer',
        'db.SmallInt',
        'db.Real',
        'db.DoublePrecision',
        'db.Boolean',
        'db.Date',
        'db.Timestamp',
        'db.Timestamptz',
        'db.Time',
        'db.Timetz',
        'db.Json',
        'db.JsonB',
      ];
      for (const a of f.attributes)
        if (!native.includes(a.name))
          emit(
            'PSL',
            `Unsupported native attribute @${a.name}; validate/extend parser support explicitly.`,
            m,
            f,
          );
      if (duplicates(f.attributes.map((a) => a.name)))
        emit('PSL', 'Duplicate native attributes.', m, f);
      const nativeTypes: Record<string, string> = {
        Uuid: 'String',
        VarChar: 'String',
        Text: 'String',
        Char: 'String',
        Citext: 'String',
        Inet: 'String',
        Xml: 'String',
        Oid: 'Int',
        Integer: 'Int',
        SmallInt: 'Int',
        Real: 'Float',
        DoublePrecision: 'Float',
        Boolean: 'Boolean',
        Date: 'DateTime',
        Timestamp: 'DateTime',
        Timestamptz: 'DateTime',
        Time: 'DateTime',
        Timetz: 'DateTime',
        Json: 'Json',
        JsonB: 'Json',
      };
      for (const a of f.attributes.filter((a) => a.name.startsWith('db.')))
        if (nativeTypes[a.name.slice(3)] !== f.type)
          emit('R04', `${a.name} is incompatible with ${f.type}.`, m, f);
      const file =
        f.section === 'File Inline' ||
        ([
          'file_type',
          'file_url',
          'file_key',
          'file_name',
          'file_description',
          'file_size',
          'file_metadata',
          'file_provider',
        ].includes(f.name) &&
          isFileModel(m));
      if (
        ann(f, 'file_key') &&
        (!file || !(f.name === 'file_key' || f.name.endsWith('_key')))
      )
        emit(
          'R09',
          '@file_key must identify a key inside a recognized file payload.',
          m,
          f,
        );
      const ordinary = [
        'Main Field Details',
        'Other Field Details',
        'Admin Managed',
      ].includes(f.section);
      const enumDefault = literalDefault(f);
      if (enums.has(f.type) && enumDefault.present) {
        const allowed = enums.get(f.type)!.values;
        const values =
          f.list && Array.isArray(enumDefault.value)
            ? enumDefault.value
            : [enumDefault.value];
        if (values.some((v) => typeof v !== 'string' || !allowed.includes(v)))
          emit('R04', `Default value is not a member of enum ${f.type}.`, m, f);
      }
      if (
        ordinary &&
        scalar &&
        !file &&
        !ann(f, 'normalise_from') &&
        zod === undefined
      )
        emit('R06', 'Client/admin field requires @zod metadata.', m, f);
      if (file && zod !== undefined)
        emit(
          'R09',
          'File payload uses shared validation; omit per-field @zod.',
          m,
          f,
        );
      if (
        scalar &&
        ordinary &&
        !file &&
        !f.optional &&
        !ann(f, 'normalise_from') &&
        ['String', 'Int', 'Float', 'Boolean', 'Json'].includes(f.type) &&
        !attr(f, 'default')
      )
        emit(
          'R19',
          'Ordinary non-null fields need an intentional Prisma default under the locked default-data rule.',
          m,
          f,
        );
      if (zod !== undefined)
        for (const finding of validateZod(f, zod, schema))
          emit(
            'R18',
            finding.message,
            m,
            f,
            finding.decision ? 'decision-required' : 'error',
          );
      if (
        ann(f, 'search') &&
        (f.type !== 'String' || f.list || attr(f, 'db.Uuid'))
      )
        emit('R22', '@search requires a non-UUID scalar String.', m, f);
      if (
        ann(f, 'number_filter') &&
        (!['Int', 'Float'].includes(f.type) || f.list)
      )
        emit('R22', '@number_filter requires Int or Float.', m, f);
      if (ann(f, 'date_filter') && f.type !== 'DateTime')
        emit('R21', '@date_filter requires DateTime.', m, f);
      const dates = ['date', 'date_time', 'time'].filter((a) => ann(f, a));
      if (
        (f.type === 'DateTime' && dates.length !== 1) ||
        (f.type !== 'DateTime' && dates.length)
      )
        emit(
          'R21',
          'DateTime requires exactly one matching date/time annotation; other types cannot use one.',
          m,
          f,
        );
      if (dates.length && isObject(zod) && zod.type !== dates[0])
        emit('R21', 'Date annotation and @zod.type must match.', m, f);
      if (
        (attr(f, 'db.Date') && dates[0] !== 'date') ||
        ((attr(f, 'db.Time') || attr(f, 'db.Timetz')) && dates[0] !== 'time')
      )
        emit(
          'R21',
          'Native date/time storage contradicts its annotation.',
          m,
          f,
        );
      for (const annotation of f.annotations.filter(
        (a) => a.name === 'order_by',
      )) {
        const order = annotation.value;
        if (
          !object(
            order,
            ['field', 'priority', 'direction'],
            ['field', 'priority', 'direction'],
            'R24',
            m,
            f,
          )
        )
          continue;
        if (
          typeof order.priority !== 'number' ||
          !Number.isSafeInteger(order.priority) ||
          order.priority < 1
        )
          emit('R24', 'priority must be a positive safe integer.', m, f);
        else priorities.push(order.priority);
        if (!['asc', 'desc'].includes(String(order.direction)))
          emit('R24', 'direction must be asc or desc.', m, f);
        if (
          typeof order.field !== 'string' ||
          !order.field ||
          order.field.trim() !== order.field
        ) {
          emit(
            'R24',
            'field must be a nonempty field path without surrounding whitespace.',
            m,
            f,
          );
          continue;
        }
        let terminal: Field | undefined;
        let fullPath: string;
        if (scalar) {
          fullPath = order.field;
          if (order.field !== f.name)
            emit(
              'R24',
              'On a scalar, order_by.field must equal the annotated field name.',
              m,
              f,
            );
          terminal = f;
        } else {
          fullPath = `${f.name}.${order.field}`;
          if (!f.name.startsWith('P_') || f.list || !relation(f).fields.length)
            emit(
              'R24',
              'Relation ordering annotations belong only on to-one P_ parent relations.',
              m,
              f,
            );
          let current = models.get(f.type);
          const segments = order.field.split('.');
          for (let i = 0; i < segments.length; i++) {
            terminal = current && knownField(current, segments[i]);
            if (!terminal) break;
            if (i < segments.length - 1) {
              if (
                !terminal.name.startsWith('P_') ||
                terminal.list ||
                !relation(terminal).fields.length
              ) {
                terminal = undefined;
                break;
              }
              current = models.get(terminal.type);
            }
          }
        }
        if (
          !terminal ||
          !isScalar(terminal) ||
          terminal.list ||
          terminal.type === 'Json'
        )
          emit(
            'R24',
            `Ordering path ${fullPath} must end at an orderable scalar and traverse only to-one parents. Parent annotation fields are relative to the parent.`,
            m,
            f,
          );
        orderPaths.push(fullPath);
      }
      if (ann(f, 'join_details')) {
        if (f.type !== 'String' || f.list || f.section !== 'CRUD Schema Ignore')
          emit(
            'R15',
            '@join_details requires an internal scalar String.',
            m,
            f,
          );
        const sources = String(ann(f, 'join_details'))
          .split(',')
          .map((s) => s.trim());
        if (
          duplicates(sources) ||
          sources.some(
            (s) =>
              s === f.name || !knownField(m, s) || !isScalar(knownField(m, s)!),
          )
        )
          emit(
            'R15',
            '@join_details must name distinct scalar sources in this model, excluding itself.',
            m,
            f,
          );
      }
      if (ann(f, 'join_direct') && ann(f, 'join_details'))
        emit(
          'R15',
          'Choose either join_direct or join_details for a source.',
          m,
          f,
        );
      if (ann(f, 'normalise_from') && zod !== undefined)
        emit(
          'R15',
          'Normalized copies are internally maintained; remove client @zod input metadata.',
          m,
          f,
        );
      if (ann(f, 'join_direct') && (!scalar || f.list || f.type === 'Json'))
        emit('R15', 'Direct normalized copies require a scalar source.', m, f);
      const auto = ann(f, 'auto_generate');
      if (auto !== undefined) {
        if (!isObject(auto))
          emit('R23', '@auto_generate requires an object.', m, f);
        else if (
          auto.type === 'sequence' &&
          object(
            auto,
            ['type', 'scope', 'start'],
            ['type', 'scope', 'start'],
            'R23',
            m,
            f,
          )
        ) {
          if (
            f.type !== 'Int' ||
            f.optional ||
            f.list ||
            attr(f, 'default')?.args !== '0' ||
            f.section !== 'CRUD Schema Ignore'
          )
            emit(
              'R23',
              'Sequence must be non-null Int @default(0) in CRUD Schema Ignore.',
              m,
              f,
            );
          if (auto.start !== 1)
            emit('R23', 'Sequence start is locked to 1.', m, f);
          if (stringArray(auto.scope, 'R23', 'scope', m, f)) {
            if (
              auto.scope.some(
                (s) =>
                  s === f.name ||
                  !knownField(m, s) ||
                  knownField(m, s)!.optional ||
                  !isScalar(knownField(m, s)!),
              )
            )
              emit(
                'R23',
                'Scope must reference existing non-null scalar fields, excluding the sequence.',
                m,
                f,
              );
            const scopedFields = [...(auto.scope as string[]), f.name];
            if (
              !uniqueSets(m).some(
                (s) =>
                  s.length === scopedFields.length &&
                  scopedFields.every((n) => s.includes(n)),
              )
            )
              emit(
                'R23',
                'Sequence requires a unique constraint covering exactly its scope plus sequence field.',
                m,
                f,
              );
          }
        } else if (
          auto.type === 'format' &&
          object(
            auto,
            ['type', 'source', 'prefix', 'pad', 'when', 'on_update'],
            ['type', 'source', 'prefix', 'pad', 'when', 'on_update'],
            'R23',
            m,
            f,
          )
        ) {
          const source = knownField(m, String(auto.source));
          const sourceAuto = source && ann(source, 'auto_generate');
          if (
            f.type !== 'String' ||
            f.list ||
            !isObject(sourceAuto) ||
            sourceAuto.type !== 'sequence'
          )
            emit(
              'R23',
              'Formatted code must be String and reference a sequence in this model.',
              m,
              f,
            );
          if (
            typeof auto.prefix !== 'string' ||
            typeof auto.pad !== 'number' ||
            !Number.isSafeInteger(auto.pad) ||
            auto.pad < 1
          )
            emit(
              'R23',
              'prefix must be a string and pad a positive integer.',
              m,
              f,
            );
          if (
            typeof auto.prefix === 'string' &&
            typeof auto.pad === 'number' &&
            Number(attr(f, 'db.VarChar')?.args) &&
            auto.prefix.length + auto.pad > Number(attr(f, 'db.VarChar')?.args)
          )
            emit(
              'R23',
              'Formatted prefix plus padding exceeds string storage capacity.',
              m,
              f,
            );
          if (auto.when !== 'empty' || auto.on_update !== 'manual_only')
            emit('R23', 'Use when empty and on_update manual_only.', m, f);
        } else
          emit('R23', 'auto_generate.type must be sequence or format.', m, f);
      }
    }
    if (duplicates(priorities))
      emit(
        'R24',
        'Ordering priorities must be unique per model, including all parent annotations.',
        m,
      );
    if (duplicates(orderPaths))
      emit('R24', 'Ordering field paths must be unique per model.', m);
    if (
      priorities.includes(Number.MAX_SAFE_INTEGER) &&
      !orderPaths.includes(pk[0]?.name)
    )
      emit(
        'R24',
        'Leave a safe integer priority available for the primary-key tie-breaker.',
        m,
      );
    const metadata = {
      status: ['Status', 'Active'],
      added_date_time: ['DateTime', 'now()'],
      modified_date_time: ['DateTime', 'now()'],
    };
    for (const [name, [type, def]] of Object.entries(metadata)) {
      const f = knownField(m, name);
      if (
        !f ||
        f.section !== 'Metadata' ||
        f.type !== type ||
        f.optional ||
        f.list ||
        attr(f, 'default')?.args !== def ||
        (name === 'modified_date_time' && !attr(f, 'updatedAt'))
      )
        emit(
          'R08',
          `Metadata field ${name} must follow the locked contract.`,
          m,
          f,
        );
    }
    for (const a of m.attributes) {
      if (!['unique', 'index', 'map'].includes(a.name))
        emit(
          'PSL',
          `Unsupported model attribute @@${a.name}.`,
          m,
          undefined,
          'error',
          a.line,
        );
      if (['unique', 'index'].includes(a.name)) {
        const fields = constraintFields(a);
        if (
          !fields.length ||
          duplicates(fields) ||
          fields.some((s) => !knownField(m, s) || !isScalar(knownField(m, s)!))
        )
          emit(
            'R17',
            `Invalid @@${a.name} field list.`,
            m,
            undefined,
            'error',
            a.line,
          );
        const precedingSections = m.sections.filter((s) => s.line < a.line);
        const section = precedingSections[precedingSections.length - 1]?.name;
        if (
          section !==
          (a.name === 'unique' ? 'Composite Unique Constraint' : 'Indexes')
        )
          emit(
            'R02',
            `@@${a.name} is in the wrong section.`,
            m,
            undefined,
            'error',
            a.line,
          );
      }
    }
    const indexes = m.attributes
      .filter((a) => a.name === 'index')
      .map(constraintFields);
    const requiredIndexes = [
      ...m.fields
        .filter(
          (f) =>
            attr(f, 'unique') ||
            ['search', 'date_filter', 'number_filter'].some((a) => ann(f, a)),
        )
        .map((f) => [f.name]),
      ...m.attributes.filter((a) => a.name === 'unique').map(constraintFields),
    ];
    for (const fields of requiredIndexes)
      if (!indexes.some((s) => sameSet(s, fields)))
        emit('R17', `Missing explicit @@index([${fields.join(', ')}]).`, m);
    // Validate the eight-field contracts without treating model relations as file fields.
    const fileGroups = [
      ...new Set([
        ...m.subsections
          .filter((s) => s.name.startsWith('File Inline - '))
          .map((s) => s.name),
        ...m.fields
          .filter((f) => f.section === 'File Inline')
          .map((f) => f.subgroup),
      ]),
    ];
    for (const label of fileGroups) {
      const match = /^File Inline - (.+) \(([a-z][a-z0-9_]*)\)$/.exec(
        label ?? '',
      );
      if (!match) {
        emit(
          'R09',
          'Inline fields need File Inline - Label (snake_case_prefix).',
          m,
        );
        continue;
      }
      validateFile(
        m,
        `${match[2]}_`,
        m.fields.filter((f) => f.subgroup === label),
        true,
      );
    }
    if (isFileModel(m))
      validateFile(
        m,
        'file_',
        m.fields.filter(
          (f) =>
            [
              'file_type',
              'file_url',
              'file_key',
              'file_name',
              'file_description',
              'file_size',
              'file_metadata',
              'file_provider',
            ].includes(f.name) ||
            (f.subgroup === 'File Details' && !attr(f, 'id')),
        ),
        false,
      );

    for (const f of m.fields.filter((f) => !isScalar(f))) {
      const target = models.get(f.type)!;
      const r = relation(f);
      const parent = r.fields.length > 0;
      if (parent) {
        if (
          f.annotations.some(
            (a) =>
              a.name.startsWith('generate_child_') ||
              a.name.startsWith('delete_plan_'),
          )
        )
          emit(
            'R03',
            'Child classification/delete-plan annotations belong on the inverse C_ relation.',
            m,
            f,
          );
        if (
          f.section !== 'Relations - Parent' ||
          !f.name.startsWith(`P_${f.type}`) ||
          f.list
        )
          emit(
            'R12',
            'Parent relation name/section/cardinality is invalid.',
            m,
            f,
          );
        if (r.fields.length !== r.references.length)
          emit(
            'R12',
            'Relation fields and references must have equal length.',
            m,
            f,
          );
        if (!uniqueSets(target).some((s) => sameSet(s, r.references)))
          emit(
            'R12',
            'Referenced fields must identify a declared unique key.',
            m,
            f,
          );
        for (const [i, fkName] of r.fields.entries()) {
          const fk = knownField(m, fkName),
            ref = knownField(target, r.references[i]);
          if (!fk || !ref) {
            emit('R12', 'Relation FK/reference field is missing.', m, f);
            continue;
          }
          if (
            fk.type !== ref.type ||
            fk.list ||
            !attr(fk, 'db.Uuid') ||
            fk.optional !== f.optional
          )
            emit(
              'R12',
              'FK must match referenced UUID type and parent optionality.',
              m,
              fk,
            );
          if (fk.section !== 'Relations - Parent' || !ann(fk, 'zod'))
            emit('R12', 'Parent FK needs @zod in Relations - Parent.', m, fk);
          const z = ann(fk, 'zod');
          if (isObject(z) && z.required !== !f.optional)
            emit(
              'R12',
              'Parent create requiredness must match relation optionality.',
              m,
              fk,
            );
        }
        const siblings = m.fields.filter(
          (x) => x.type === f.type && relation(x).fields.length,
        );
        if (
          (siblings.length === 1 && f.name !== `P_${f.type}`) ||
          (siblings.length > 1 &&
            !new RegExp(`^P_${f.type}_[A-Z][A-Za-z0-9]*$`).test(f.name))
        )
          emit(
            'R01',
            'Single parents use P_Model; every repeated parent needs a PascalCase purpose suffix.',
            m,
            f,
          );
        const targetPk = target.fields.find((x) => attr(x, 'id'));
        if (
          r.fields.length !== 1 ||
          r.references.length !== 1 ||
          !targetPk ||
          r.references[0] !== targetPk.name
        )
          emit(
            'R12',
            'Compact relation rules require one FK referencing the parent primary key; composite/non-primary references are unsupported.',
            m,
            f,
          );
        const scalarSuffix = targetPk
          ? relationScalarSuffix(f, targetPk.name)
          : undefined;
        if (scalarSuffix === undefined)
          emit(
            'R01',
            'FK must equal the parent primary-key name, followed by _snake_case_suffix for a purpose relation.',
            m,
            f,
          );
        if (
          siblings.length > 1 &&
          scalarSuffix !== undefined &&
          siblings.filter(
            (x) => relationScalarSuffix(x, targetPk!.name) === scalarSuffix,
          ).length > 1
        )
          emit(
            'R01',
            'Repeated parent relations must use distinct scalar suffixes.',
            m,
            f,
          );
        const inverse = target.fields.filter(
          (c) =>
            c.type === m.name &&
            !relation(c).fields.length &&
            relation(c).name === r.name,
        );
        if (inverse.length !== 1)
          emit(
            'R12',
            'Parent relation must resolve exactly one matching inverse relation.',
            m,
            f,
          );
        for (const source of target.fields.filter(
          (s) => ann(s, 'join_direct') || ann(s, 'join_details'),
        )) {
          const copies = m.fields.filter(
            (c) => ann(c, 'normalise_from') === `${f.name}.${source.name}`,
          );
          if (copies.length !== 1)
            emit(
              'R15',
              `Expected exactly one normalized copy for ${f.name}.${source.name}; found ${copies.length}.`,
              m,
              f,
            );
          if (
            scalarSuffix !== undefined &&
            copies.some(
              (c) =>
                c.name !==
                source.name + (scalarSuffix ? `_${scalarSuffix}` : ''),
            )
          )
            emit(
              'R15',
              `Normalized copy must be named ${source.name}${scalarSuffix ? `_${scalarSuffix}` : ''}.`,
              m,
              f,
            );
        }
      } else {
        if (
          f.section !== 'Relations - Child' ||
          !new RegExp(`^C_${f.type}(?:_[A-Z][A-Za-z0-9]*)?$`).test(f.name)
        )
          emit(
            'R12',
            'Inverse relation must use C_Model[_Purpose] in Relations - Child.',
            m,
            f,
          );
        const kinds = CHILD_KINDS.filter((k) =>
          ann(f, `generate_child_${k}_schema`),
        );
        const plans = DELETE_PLANS.filter((k) => ann(f, `delete_plan_${k}`));
        if (kinds.length !== 1)
          emit(
            'R13',
            'Child relation needs exactly one generation classification.',
            m,
            f,
          );
        if (plans.length !== 1)
          emit('R14', 'Child relation needs exactly one delete plan.', m, f);
        if (kinds.length === 1 && kinds[0] !== 'other')
          ownerEdges.push({ parent: m, field: f });
        const inverse = target.fields.filter(
          (p) =>
            p.type === m.name &&
            relation(p).fields.length &&
            relation(p).name === r.name,
        );
        if (inverse.length !== 1)
          emit(
            'R12',
            'Child relation must resolve exactly one parent FK relation.',
            m,
            f,
          );
        else {
          const role = inverse[0].name.slice(`P_${m.name}`.length);
          if (f.name !== `C_${target.name}${role}`)
            emit(
              'R01',
              `Child purpose must match inverse ${inverse[0].name}; expected C_${target.name}${role}.`,
              m,
              f,
            );
          if (
            !f.list &&
            !uniqueSets(target).some((s) =>
              sameSet(s, relation(inverse[0]).fields),
            )
          )
            emit(
              'R12',
              'A singular inverse relation requires unique child foreign keys.',
              m,
              f,
            );
          if (
            plans[0] === 'detach' &&
            (!inverse[0].optional ||
              relation(inverse[0]).fields.some(
                (n) => !knownField(target, n)?.optional,
              ))
          )
            emit(
              'R14',
              'Detach requires optional parent relation and nullable FKs.',
              m,
              f,
            );
          const action = relation(inverse[0]).on_delete;
          if (
            (plans[0] === 'restrict' &&
              ['Cascade', 'SetNull', 'SetDefault'].includes(action ?? '')) ||
            (plans[0] === 'detach' && action === 'Cascade')
          )
            emit(
              'R14',
              'Database onDelete conflicts with the application delete plan.',
              m,
              f,
            );
        }
      }
    }
    for (const f of m.fields) {
      const normalize = ann(f, 'normalise_from');
      if (normalize) {
        const parts = String(normalize).split('.');
        const p = knownField(m, parts[0]);
        const source =
          p && models.get(p.type)?.fields.find((x) => x.name === parts[1]);
        if (
          parts.length !== 2 ||
          !p?.name.startsWith('P_') ||
          !relation(p).fields.length ||
          !source ||
          !(ann(source, 'join_direct') || ann(source, 'join_details'))
        )
          emit(
            'R15',
            'normalise_from must resolve P_Relation.source with a join annotation.',
            m,
            f,
          );
        else {
          if (f.type !== source.type || f.list !== source.list)
            emit('R15', 'Normalized copy has incompatible type.', m, f);
          const length = Number(attr(f, 'db.VarChar')?.args),
            sourceLength = Number(attr(source, 'db.VarChar')?.args);
          if (length && (!sourceLength || length < sourceLength))
            emit(
              'R15',
              'Normalized target capacity is smaller than/unproven against its source.',
              m,
              f,
            );
          if (
            f.section !== 'Relations - Parent' &&
            f.section !== 'CRUD Schema Ignore'
          )
            emit(
              'R15',
              'Normalized copies belong to Relations - Parent or CRUD Schema Ignore.',
              m,
              f,
            );
          const parentPk = models
            .get(p!.type)
            ?.fields.find((x) => attr(x, 'id'));
          const suffix = parentPk
            ? relationScalarSuffix(p!, parentPk.name)
            : undefined;
          if (
            suffix !== undefined &&
            f.name !== source.name + (suffix ? `_${suffix}` : '')
          )
            emit(
              'R15',
              `Normalized field must be exactly ${source.name}${suffix ? `_${suffix}` : ''}.`,
              m,
              f,
            );
          if (source.optional && !f.optional)
            emit(
              'R15',
              'Nullable normalized source requires a nullable target to preserve null values.',
              m,
              f,
            );
          if (!f.optional && !attr(f, 'default'))
            emit(
              'R15',
              'A non-null normalized copy needs a default for missing parent values/detach.',
              m,
              f,
            );
        }
      }
      const history = ann(f, 'history_table');
      if (history !== undefined) {
        const edges = m.fields.filter(
          (c) => c.type === history && ann(c, 'generate_child_history_schema'),
        );
        if (edges.length !== 1)
          emit(
            'R25',
            'history_table must resolve exactly one history child relation.',
            m,
            f,
          );
        else {
          const historyModel = models.get(edges[0].type)!;
          const oldValue = knownField(historyModel, 'old_' + f.name);
          const newValue = knownField(historyModel, 'new_' + f.name);
          const timestamp = knownField(historyModel, 'changed_date_time');
          if (!isScalar(f) || f.list)
            emit(
              'R25',
              'History tracking requires a scalar source field.',
              m,
              f,
            );
          if (
            !oldValue ||
            oldValue.type !== f.type ||
            oldValue.list !== f.list ||
            !oldValue.optional
          )
            emit(
              'R25',
              'History needs nullable old_' +
                f.name +
                ' with the source field type.',
              m,
              f,
            );
          if (
            !newValue ||
            newValue.type !== f.type ||
            newValue.list !== f.list ||
            newValue.optional !== f.optional
          )
            emit(
              'R25',
              'History needs new_' +
                f.name +
                ' with the source field type and nullability.',
              m,
              f,
            );
          if (
            !timestamp ||
            timestamp.type !== 'DateTime' ||
            timestamp.list ||
            timestamp.optional ||
            !ann(timestamp, 'date_time')
          )
            emit(
              'R25',
              'History needs non-null changed_date_time DateTime with @date_time.',
              m,
              f,
            );
        }
      }
    }
    validateCache(m);
    checkDetailsCycles(m);
    // Validate mapped identifiers as strings; SQL generators must quote, not interpolate unchecked names.
    for (const item of [m, ...m.fields]) {
      if (attr(item, 'map')) {
        try {
          if (!databaseName(item)) throw new Error();
        } catch {
          emit('PSL', '@map/@@map must contain a nonempty quoted string.', m);
        }
      }
    }
  }
  const generationOwners = new Map<string, Model>();
  for (const model of schema.models) {
    const owners = ownerEdges.filter((edge) => edge.field.type === model.name);
    const roots = model.annotations.filter(
      (annotation) => annotation.name === 'codegen',
    );
    const count = roots.length + owners.length;
    if (count !== 1) {
      const descriptions = [
        ...roots.map((root) => '@codegen ' + String(root.value)),
        ...owners.map((edge) => edge.parent.name + '.' + edge.field.name),
      ];
      emit(
        'R29',
        count === 0
          ? 'Model needs exactly one generation owner: @codegen on the model or a file/direct/link/history child relation. Other child relations do not count.'
          : 'Model has multiple generation owners: ' +
              descriptions.join(', ') +
              '. Keep exactly one root or file/direct/link/history child owner.',
        model,
      );
    }
    if (count === 1 && owners.length === 1)
      generationOwners.set(model.name, owners[0].parent);
  }
  for (const model of schema.models) {
    const visited = new Set<string>();
    let current = model;
    while (generationOwners.has(current.name)) {
      if (visited.has(current.name)) {
        emit(
          'R29',
          'Generation ownership cycle: ' +
            [...visited, current.name].join(' -> ') +
            '. Child ownership must lead to a root @codegen model.',
          model,
        );
        break;
      }
      visited.add(current.name);
      current = generationOwners.get(current.name)!;
    }
  }
  validateUpdateApis();
  return out;

  function validateUpdateApis(): void {
    const snake = (name: string) =>
      name
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .toLowerCase();
    const canGenerateCrud = (m: Model) => {
      const incoming = ownerEdges.filter((edge) => edge.field.type === m.name);
      return (
        ann(m, 'codegen') !== undefined ||
        (incoming.length === 1 &&
          ann(incoming[0].field, 'generate_child_direct_schema') !== undefined)
      );
    };
    const groupFor = (m: Model): string => {
      const seen = new Set<string>();
      let current = m;
      while (!seen.has(current.name)) {
        seen.add(current.name);
        const group = ann(current, 'codegen');
        if (typeof group === 'string') return 'group:' + group;
        const parent = generationOwners.get(current.name);
        if (!parent) break;
        current = parent;
      }
      return 'unresolved:' + m.name;
    };
    const fileFields = new Set([
      'file_type',
      'file_url',
      'file_key',
      'file_name',
      'file_description',
      'file_size',
      'file_metadata',
      'file_provider',
    ]);
    const generated = new Map<string, Map<string, Set<string>>>();
    const custom = new Map<
      string,
      Map<string, { model: Model; annotation: Annotation }[]>
    >();
    const classMembers = new Set([
      'constructor',
      'prisma',
      'redis',
      'service',
      'logger',
      '_cron',
      '_storage_file',
      '_format',
      '_timezone',
    ]);
    const reserve = (m: Model, method: string, purpose: string) => {
      const group = groupFor(m);
      const methods = generated.get(group) ?? new Map<string, Set<string>>();
      const declarations = methods.get(method) ?? new Set<string>();
      declarations.add(m.name + ' (' + purpose + ')');
      methods.set(method, declarations);
      generated.set(group, methods);
    };
    for (const m of schema.models.filter(canGenerateCrud)) {
      const table = snake(m.name);
      for (const operation of [
        'find',
        'create',
        'update',
        'create_update',
        'delete',
      ])
        reserve(m, operation + '_' + table, 'ordinary CRUD');
      const cacheApis = m.cache.find((a) => a.name === 'cache_apis')?.value;
      if (strings(cacheApis))
        for (const api of cacheApis)
          if ((CACHE_APIS as readonly string[]).includes(api))
            reserve(m, 'get_' + table + '_' + api, 'cache API');
      if (m.cache.length) reserve(m, 'reset_cache_' + table, 'cache reset');
      const inlinePrefixes = new Set(
        m.fields
          .filter((f) => f.section === 'File Inline' && f.name.endsWith('_key'))
          .map((f) => f.name.slice(0, -4)),
      );
      for (const prefix of inlinePrefixes) {
        reserve(m, 'generate_' + prefix + '_presigned_url', 'inline file');
        reserve(m, 'update_' + prefix, 'inline file');
        reserve(m, 'delete_' + prefix, 'inline file');
      }
      for (const child of m.fields.filter((f) =>
        ann(f, 'generate_child_file_schema'),
      )) {
        const file = snake(child.type);
        reserve(m, 'generate_' + file + '_presigned_url', 'external file');
        reserve(m, 'create_' + file, 'external file');
        reserve(m, 'delete_' + file, 'external file');
      }
      if (m.fields.some((f) => ann(f, 'join_direct') || ann(f, 'join_details')))
        for (const operation of ['one', 'all'])
          for (const suffix of ['join_data', 'join_easy_data'])
            reserve(
              m,
              'update_' + operation + '_' + table + '_' + suffix,
              'join maintenance',
            );
    }
    for (const m of schema.models) {
      const declarations = m.update_apis ?? [];
      if (declarations.length && !canGenerateCrud(m))
        emit(
          'R34',
          'Custom update APIs belong only to a main @codegen model or an owned direct child; file/link/history/other references do not create CRUD ownership.',
          m,
          undefined,
          'error',
          declarations[0].line,
        );
      for (const annotation of declarations) {
        const raw = annotation.value;
        const issue = (
          message: string,
          severity: Diagnostic['severity'] = 'error',
        ) => {
          emit('R34', message, m, undefined, severity, annotation.line);
          if (isObject(raw) && typeof raw.api_name === 'string')
            out[out.length - 1].field_or_relation = raw.api_name;
        };
        const locate = (start: number) => {
          for (const finding of out.slice(start)) {
            finding.line = annotation.line;
            if (isObject(raw) && typeof raw.api_name === 'string')
              finding.field_or_relation = raw.api_name;
          }
        };
        const start = out.length;
        const validObject = object(
          raw,
          ['api_name', 'on_fields', 'fields'],
          ['api_name', 'on_fields', 'fields'],
          'R34',
          m,
        );
        locate(start);
        if (!validObject) continue;
        const validName =
          typeof raw.api_name === 'string' &&
          /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(raw.api_name);
        if (!validName)
          issue('api_name must be a nonempty snake_case method name.');
        else {
          const group = groupFor(m);
          const methods =
            custom.get(group) ??
            new Map<string, { model: Model; annotation: Annotation }[]>();
          const entries = methods.get(raw.api_name as string) ?? [];
          entries.push({ model: m, annotation });
          methods.set(raw.api_name as string, entries);
          custom.set(group, methods);
          if (classMembers.has(raw.api_name as string))
            issue(
              'api_name collides with a controller/service class member: ' +
                raw.api_name +
                '.',
            );
          const reserved = generated.get(group)?.get(raw.api_name as string);
          if (reserved?.size)
            issue(
              'api_name collides with a generated method in the same codegen group: ' +
                [...reserved].join(', ') +
                '.',
            );
        }
        const listStart = out.length;
        const selectorsValid = stringArray(
          raw.on_fields,
          'R34',
          'on_fields',
          m,
        );
        const fieldsValid = stringArray(raw.fields, 'R34', 'fields', m);
        locate(listStart);
        for (const key of ['on_fields', 'fields'] as const)
          if (strings(raw[key]) && raw[key].length === 0)
            issue(key + ' must not be empty.');
        if (selectorsValid) {
          for (const name of raw.on_fields as string[]) {
            const field = knownField(m, name);
            if (!field || !isScalar(field))
              issue(
                'on_fields entry ' +
                  name +
                  ' must be an existing scalar field on ' +
                  m.name +
                  '.',
              );
          }
          if (
            !uniqueSets(m).some(
              (unique) =>
                unique.length > 0 &&
                unique.every((name) =>
                  (raw.on_fields as string[]).includes(name),
                ),
            )
          )
            issue(
              'on_fields must contain the complete primary key, a single-field unique key or a complete composite unique constraint. Additional selector fields are allowed.',
            );
        }
        if (fieldsValid) {
          for (const name of raw.fields as string[]) {
            const field = knownField(m, name);
            if (!field || !isScalar(field)) {
              issue(
                'fields entry ' +
                  name +
                  ' must be an existing scalar field on ' +
                  m.name +
                  '.',
              );
              continue;
            }
            const protectedField =
              attr(field, 'id') ||
              attr(field, 'updatedAt') ||
              field.annotations.some((a) =>
                [
                  'auto_generate',
                  'join_details',
                  'normalise_from',
                  'file_key',
                ].includes(a.name),
              ) ||
              field.section === 'File Inline' ||
              (isFileModel(m) && fileFields.has(field.name)) ||
              (field.section === 'Metadata' && field.name !== 'status') ||
              /^(uuid|autoincrement|dbgenerated|cuid|ulid)\(/.test(
                attr(field, 'default')?.args.trim() ?? '',
              );
            if (protectedField) {
              issue(
                'fields entry ' +
                  name +
                  ' is protected: primary/generated/computed/normalized/timestamp/file data cannot be assigned by a scalar custom update API.',
              );
              continue;
            }
            const parentFk = m.fields.some(
              (f) => !isScalar(f) && relation(f).fields.includes(name),
            );
            const sharedStatus =
              field.name === 'status' &&
              field.section === 'Metadata' &&
              field.type === 'Status' &&
              !field.list;
            const writableSection = [
              'Main Field Details',
              'Other Field Details',
              'Admin Managed',
              'CRUD Schema Ignore',
            ].includes(field.section);
            if (!writableSection && !parentFk && !sharedStatus)
              issue(
                'fields entry ' +
                  name +
                  ' is not an ordinary/admin/internal validated scalar, parent FK or shared metadata status.',
              );
            if (!sharedStatus && ann(field, 'zod') === undefined)
              issue(
                'fields entry ' +
                  name +
                  ' needs applicable @zod metadata. Only metadata status uses the shared enum rule.',
              );
          }
          const scopeFields = new Set<string>();
          for (const field of m.fields) {
            const rule = ann(field, 'auto_generate');
            if (
              isObject(rule) &&
              rule.type === 'sequence' &&
              strings(rule.scope)
            )
              rule.scope.forEach((name) => scopeFields.add(name));
          }
          for (const name of raw.fields as string[])
            if (scopeFields.has(name))
              issue(
                'Updating automatic-sequence scope field ' +
                  name +
                  ' requires an explicit scope-reassignment policy before generating this API.',
                'decision-required',
              );
        }
        if (selectorsValid && fieldsValid)
          for (const name of raw.fields as string[])
            if ((raw.on_fields as string[]).includes(name))
              issue(
                'Field ' +
                  name +
                  ' occurs in both on_fields and fields. Resolve old/new selector input naming before generating an ambiguous flat DTO.',
                'decision-required',
              );
      }
    }
    for (const methods of custom.values())
      for (const [name, entries] of methods)
        if (entries.length > 1)
          for (const entry of entries)
            emit(
              'R34',
              'Duplicate api_name ' +
                name +
                ' in the same codegen group: ' +
                entries
                  .map((x) => x.model.name + ' at line ' + x.annotation.line)
                  .join(', ') +
                '.',
              entry.model,
              undefined,
              'error',
              entry.annotation.line,
            );
  }

  function checkDetailsCycles(m: Model) {
    const done = new Set<string>(),
      active = new Set<string>();
    const visit = (f: Field, trail: string[]) => {
      if (active.has(f.name)) {
        emit(
          'R15',
          `Cyclic join_details sources: ${[...trail, f.name].join(' -> ')}.`,
          m,
          f,
        );
        return;
      }
      if (done.has(f.name)) return;
      active.add(f.name);
      for (const name of String(ann(f, 'join_details') ?? '')
        .split(',')
        .map((x) => x.trim())) {
        const source = knownField(m, name);
        if (source && ann(source, 'join_details'))
          visit(source, [...trail, f.name]);
      }
      active.delete(f.name);
      done.add(f.name);
    };
    for (const f of m.fields.filter((f) => ann(f, 'join_details')))
      visit(f, []);
  }

  function validateFile(
    m: Model,
    prefix: string,
    fields: Field[],
    inline: boolean,
  ) {
    const names = inline
      ? [
          'file_type',
          'url',
          'key',
          'name',
          'description',
          'size',
          'metadata',
          'file_provider',
        ]
      : [
          'type',
          'url',
          'key',
          'name',
          'description',
          'size',
          'metadata',
          'provider',
        ];
    if (
      fields.length !== 8 ||
      names.some((n) => !fields.some((f) => f.name === prefix + n))
    )
      emit(
        inline ? 'R09' : 'R10',
        `File group ${prefix} must contain exactly eight fields.`,
        m,
      );
    for (const [i, name] of names.entries()) {
      const f = fields.find((f) => f.name === prefix + name);
      if (!f) continue;
      const type = [
        'FileType',
        'String',
        'String',
        'String',
        'String',
        'Int',
        'Json',
        'FileProvider',
      ][i];
      const def = [
        'NoFile',
        '""',
        '""',
        '""',
        '""',
        '0',
        '"{}"',
        'NoFileProvider',
      ][i];
      if (
        f.type !== type ||
        f.optional ||
        f.list ||
        attr(f, 'default')?.args !== def
      )
        emit(
          'R09',
          `${f.name} must be non-null ${type} with default ${def}.`,
          m,
          f,
        );
      if (
        i >= 1 &&
        i <= 4 &&
        attr(f, 'db.VarChar')?.args !== (i === 4 ? '2000' : '300')
      )
        emit('R09', 'File strings require the locked VarChar capacity.', m, f);
      if (
        (i !== 1 && !ann(f, 'find_ignore')) ||
        (i === 1 && ann(f, 'find_ignore'))
      )
        emit(
          'R11',
          'Only file_url is visible; the other seven file fields need @find_ignore.',
          m,
          f,
        );
      if ((i === 2 && !ann(f, 'file_key')) || (i !== 2 && ann(f, 'file_key')))
        emit('R09', '@file_key belongs on the file key.', m, f);
    }
  }
  function resolvePath(m: Model, path: string): Field | undefined {
    let current = m;
    let field: Field | undefined;
    for (const segment of path.split('.')) {
      field = knownField(current, segment);
      if (!field || !models.has(field.type)) return;
      current = models.get(field.type)!;
    }
    return field;
  }
  function validateCache(m: Model) {
    if (duplicates(m.cache.map((a) => a.name)))
      emit('R31', 'Cache directives must be declared at most once.', m);
    if (!m.cache.length) return;
    const get = (key: string) => m.cache.find((a) => a.name === key)?.value;
    for (const name of CACHE_ANNOTATIONS)
      if (get(name) === undefined)
        emit('R31', `Cache configuration is missing @${name}.`, m);
    const apis = get('cache_apis');
    if (
      stringArray(apis, 'R31', 'cache_apis', m) &&
      apis.some((a) => !(CACHE_APIS as readonly string[]).includes(a))
    )
      emit('R31', 'Unknown cache API name.', m);
    const scope = get('cache_scope');
    if (
      object(scope, ['fields'], ['fields'], 'R32', m) &&
      stringArray(scope.fields, 'R32', 'scope.fields', m)
    ) {
      const fk = m.fields.flatMap((f) => relation(f).fields);
      if (
        scope.fields.some(
          (n) =>
            !knownField(m, n) ||
            (!attr(knownField(m, n)!, 'id') && !fk.includes(n)),
        )
      )
        emit('R32', 'Cache scope fields must be primary IDs or parent FKs.', m);
      if (strings(apis) && apis.some((a) => a.endsWith('_multiple'))) {
        if (scope.fields.length !== 1)
          emit(
            'R32',
            'Multiple-cache request mapping needs a decision for direct or composite scope.',
            m,
            undefined,
            'decision-required',
          );
      }
    }
    const cache = get('cache');
    if (
      object(
        cache,
        ['simple_fields', 'child_count_list', 'child_data_list'],
        ['simple_fields', 'child_count_list', 'child_data_list'],
        'R31',
        m,
      )
    ) {
      if (stringArray(cache.simple_fields, 'R31', 'simple_fields', m)) {
        if (
          strings(apis) &&
          apis.includes('cache_simple') &&
          !cache.simple_fields.length
        )
          emit('R31', 'cache_simple requires readable simple_fields.', m);
        if (
          cache.simple_fields.some(
            (n) =>
              !knownField(m, n) ||
              !isScalar(knownField(m, n)!) ||
              ann(knownField(m, n)!, 'find_ignore'),
          )
        )
          emit(
            'R31',
            'simple_fields must contain only readable scalar fields.',
            m,
          );
      }
      for (const list of ['child_count_list', 'child_data_list']) {
        if (stringArray(cache[list], 'R32', list, m))
          for (const path of cache[list] as string[]) {
            const final = resolvePath(m, path);
            if (
              !path.startsWith('C_') ||
              !final ||
              (list === 'child_count_list' && !final.list)
            )
              emit(
                'R32',
                `${list} path ${path} must resolve real relations; counts require a list terminal.`,
                m,
              );
          }
      }
    }
    const refresh = get('cache_refresh');
    if (object(refresh, ['parents', 'childs'], ['parents', 'childs'], 'R33', m))
      for (const [key, prefix] of [
        ['parents', 'P_'],
        ['childs', 'C_'],
      ]) {
        if (stringArray(refresh[key], 'R33', key, m))
          for (const name of refresh[key] as string[]) {
            const f = knownField(m, name);
            if (!f || !models.has(f.type) || !name.startsWith(prefix))
              emit(
                'R33',
                `Refresh target ${name} must be a real direct ${key} relation.`,
                m,
              );
          }
      }
  }
}

// REPORTING AND CLI

export type PrismaGateResult = {
  status: 'passed' | 'failed' | 'blocked';
  version?: string;
  diagnostics: Diagnostic[];
};
export type ValidationReport = {
  status: 'passed' | 'failed' | 'incomplete';
  schema_path: string;
  group_settings_checked: boolean;
  prisma: PrismaGateResult['status'];
  prisma_version?: string;
  models: {
    name: string;
    result: 'passed' | 'failed' | 'incomplete';
    diagnostics: Diagnostic[];
  }[];
  global_diagnostics: Diagnostic[];
  summary: {
    models: number;
    passed: number;
    failed: number;
    incomplete: number;
    errors: number;
    decisions: number;
    blocked_checks: number;
  };
  scope: string[];
};

const CORRECTIONS: Record<string, string> = {
  PSL: 'Correct the Prisma declaration at the reported line, then run validation again.',
  R01: 'Use PascalCase model names, snake_case scalar names, and matching P_/C_ purpose suffixes.',
  R02: `Keep each base section once in this order: ${SECTIONS.join(' > ')}.`,
  R03: 'Use approved directives: field/relation metadata as inline ///; @update_api as // inside Custom Update APIs; cache directives as // below Cache APIs.',
  R04: 'Use an approved Prisma scalar or declared enum and a matching Zod type/default.',
  R05: 'Use one primary field: String @id @default(uuid(7)) @db.Uuid.',
  R06: 'Add a valid inline @zod JSON object containing the approved type and create requiredness.',
  R08: 'Restore status, added_date_time and modified_date_time with the locked defaults and timestamp annotations.',
  R09: 'Use the eight-field file contract, including FileProvider @default(NoFileProvider); remove legacy @awsKey and per-field file Zod metadata.',
  R10: 'Provide all eight child-file payload fields; retain the ordinary model skeleton and parent relationship.',
  R11: 'Keep only file_url visible. Add @find_ignore to the other seven file payload fields.',
  R12: 'Correct the FK, referenced unique key and matching inverse relation; keep nullability and required input consistent.',
  R13: 'Declare one child category per inverse relation and at most one generation owner for each child model.',
  R14: 'Declare one delete plan; detach requires nullable FK fields and an optional P_ relation.',
  R15: 'Resolve the exact source relation/field and maintain compatible internal normalized copies and defaults.',
  R17: 'Add the explicit required index using the exact ordered fields under Indexes; retain existing manual indexes.',
  R18: 'Correct the @zod type-specific JSON properties, bounds, default or Prisma nullability.',
  R19: 'Provide intentional default data; use nullable storage only when null has a defined meaning.',
  R21: 'Use the matching date/time annotation, native type and valid chronological bounds.',
  R22: 'Use @search on eligible strings, @number_filter on Int/Float, and @date_filter on dates.',
  R23: 'Correct the sequence scope/source, start/default, format parameters and corresponding uniqueness.',
  R24: 'Use distinct positive ordering priorities with asc/desc on sortable scalar fields.',
  R25: 'Use one history child with matching old_<field>, new_<field> and changed_date_time fields; old values must be nullable.',
  R29: 'Load valid codegen group settings and give every model exactly one root @codegen or file/direct/link/history child owner; other does not count.',
  R31: 'Use only the seven locked cache API names and readable scalar simple_fields.',
  R32: 'Use actual ID/FK scope fields and real nested relation paths; counts need a list terminal.',
  R33: 'List actual direct parent/child relation fields in cache_refresh; omit unrelated targets.',
  R34: 'Declare @update_api as // inside Custom Update APIs with exactly api_name, on_fields and fields. Use a unique same-group method name, a complete unique selector and validated editable scalars; exclude protected fields.',
};

function enrichDiagnostics(
  schema: Schema,
  findings: Diagnostic[],
): Diagnostic[] {
  const seen = new Set<string>();
  return findings.flatMap((original) => {
    const finding = { ...original };
    const owner = schema.models.find(
      (m) =>
        m.line <= finding.line &&
        (m.end_line ?? Number.MAX_SAFE_INTEGER) >= finding.line,
    );
    if (!finding.model && owner) finding.model = owner.name;
    const model = schema.models.find((m) => m.name === finding.model);
    if (!finding.field_or_relation)
      finding.field_or_relation = model?.fields.find(
        (f) => f.line === finding.line,
      )?.name;
    if (!finding.suggested_change) {
      const index = /Missing explicit (@@index\(\[.*?\]\))/.exec(
        finding.message,
      );
      const section = /Missing required section (\/\/ .+)\.$/.exec(
        finding.message,
      );
      finding.suggested_change =
        finding.severity === 'decision-required'
          ? 'Resolve this implementation decision before generating the corresponding runtime behavior; do not infer a policy.'
          : index
            ? `Add ${index[1]} under // Indexes.`
            : section
              ? `Add ${section[1]} in the required position, even when empty.`
              : (CORRECTIONS[finding.rule_id] ??
                'Correct the reported configuration and rerun validation.');
    }
    const key = JSON.stringify([
      finding.rule_id,
      finding.severity,
      finding.model,
      finding.field_or_relation,
      finding.line,
      finding.message,
    ]);
    if (seen.has(key)) return [];
    seen.add(key);
    return [finding];
  });
}

export function buildReport(
  schema: Schema,
  diagnostics: Diagnostic[],
  schemaPath: string,
  prisma: PrismaGateResult,
  groupsChecked: boolean,
): ValidationReport {
  const findings = enrichDiagnostics(schema, [
    ...diagnostics,
    ...prisma.diagnostics,
  ]);
  const errors = findings.filter((d) => d.severity === 'error').length;
  const blocked = findings.filter((d) => d.severity === 'blocked').length;
  const names = [...new Set(schema.models.map((m) => m.name))];
  const global = findings.filter((d) => !d.model || !names.includes(d.model));
  const globalBlocked =
    prisma.status !== 'passed' || global.some((d) => d.severity === 'blocked');
  const models: ValidationReport['models'] = names.map((name) => {
    const list = findings
      .filter((d) => d.model === name)
      .sort((a, b) => a.line - b.line || a.rule_id.localeCompare(b.rule_id));
    return {
      name,
      result: list.some((d) => d.severity === 'error')
        ? 'failed'
        : globalBlocked || list.some((d) => d.severity === 'blocked')
          ? 'incomplete'
          : 'passed',
      diagnostics: list,
    };
  });
  return {
    status: errors
      ? 'failed'
      : blocked || prisma.status !== 'passed'
        ? 'incomplete'
        : 'passed',
    schema_path: schemaPath,
    group_settings_checked: groupsChecked,
    prisma: prisma.status,
    prisma_version: prisma.version,
    models,
    global_diagnostics: global,
    summary: {
      models: models.length,
      passed: models.filter((m) => m.result === 'passed').length,
      failed: models.filter((m) => m.result === 'failed').length,
      incomplete: models.filter((m) => m.result === 'incomplete').length,
      errors,
      decisions: findings.filter((d) => d.severity === 'decision-required')
        .length,
      blocked_checks: blocked,
    },
    scope: [
      'Schema structure, Prisma data model and static custom annotations.',
      'R34 custom update declarations, scalar eligibility, unique-selector coverage and same-group generated method names included.',
      groupsChecked
        ? 'Codegen group settings and model membership included.'
        : 'Codegen group settings could not be checked; validation is incomplete.',
      'Runtime authorization, query execution, transactions, storage, Redis and API response behavior are outside this schema-only check.',
      'Custom DTO omission/default handling, non-null unique selector values and post-save history/join/cache behavior require separate runtime checks.',
    ],
  };
}

export function renderConsole(
  report: ValidationReport,
  errorsOnly = false,
): string {
  const lines = [
    'Prisma Schema Validation',
    `Schema: ${report.schema_path}`,
    `Prisma structural check: ${report.prisma.toUpperCase()}${report.prisma_version ? ` (${report.prisma_version})` : ''}`,
    `Group settings: ${report.group_settings_checked ? 'included' : 'not checked; required settings could not be loaded'}`,
    '',
  ];
  const append = (list: Diagnostic[]) => {
    for (const [i, d] of list.entries()) {
      lines.push(
        `${i + 1}. ${d.severity.toUpperCase().replace('-', ' ')} [${d.rule_id}]`,
      );
      if (d.field_or_relation)
        lines.push(`   Field/relation: ${d.field_or_relation}`);
      if (d.line > 0) lines.push(`   Line: ${d.line}`);
      lines.push(
        `   Issue: ${d.message}`,
        `   Suggested action: ${d.suggested_change}`,
        '',
      );
    }
  };
  if (report.global_diagnostics.length) {
    lines.push('SCHEMA / CONFIGURATION', '');
    append(report.global_diagnostics);
  }
  for (const model of report.models) {
    if (errorsOnly && model.result === 'passed' && !model.diagnostics.length)
      continue;
    lines.push(
      `MODEL: ${model.name}`,
      `Result: ${model.result.toUpperCase()}`,
      '',
    );
    append(model.diagnostics);
  }
  const s = report.summary;
  lines.push(
    'SUMMARY',
    `Models checked: ${s.models}`,
    `Passed: ${s.passed}`,
    `Failed: ${s.failed}`,
    `Incomplete: ${s.incomplete}`,
    `Errors: ${s.errors}`,
    `Decisions required: ${s.decisions}`,
    `Blocked checks: ${s.blocked_checks}`,
    '',
    report.status === 'passed'
      ? 'VALIDATION PASSED — schema checks within the stated scope.'
      : report.status === 'failed'
        ? 'VALIDATION FAILED'
        : 'VALIDATION INCOMPLETE',
    ...(s.decisions
      ? ['Runtime decisions remain; they are not treated as schema violations.']
      : []),
    '',
    ...report.scope.map((s) => `Scope: ${s}`),
  );
  return lines.join('\n');
}

function cleanPrismaError(message: string): string {
  return message
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/postgres(?:ql)?:\/\/[^\s"']+/g, '[connection URL redacted]');
}

export function prismaErrorDiagnostics(
  message: string,
  schema: Schema,
): Diagnostic[] {
  const text = cleanPrismaError(message);
  const blocks = text.split(/(?:^|\n)error:\s*/i).slice(1);
  if (!blocks.length)
    return [
      {
        rule_id: 'PSL',
        severity: 'blocked',
        line: 0,
        message:
          'Prisma could not produce a validated data model. Check package compatibility and native tooling.',
        suggested_change:
          'Use a matching @prisma/internals version for your installed Prisma and run your project Prisma validation command.',
      },
    ];
  return blocks.map((block) => {
    const line = Number(
      /(?:-->\s*[^\n]*?\.prisma:|\bline\s+)(\d+)/i.exec(block)?.[1] ?? 0,
    );
    const owner = schema.models.find(
      (m) => m.line <= line && (m.end_line ?? Infinity) >= line,
    );
    const field = owner?.fields.find((f) => f.line === line)?.name;
    // Exclude source excerpts, which can contain connection strings or application secrets.
    const detail = block
      .split(/\n\s*-->|\n\s*\d+\s*\||Validation Error Count/)[0]
      .trim()
      .slice(0, 1800);
    return {
      rule_id: 'PSL',
      severity: 'error' as const,
      model: owner?.name,
      field_or_relation: field,
      line,
      message: detail,
    };
  });
}

export async function runPrismaGate(
  source: string,
  schema: Schema,
  schemaPath: string,
): Promise<PrismaGateResult> {
  const bases = [
    ...new Set([
      process.cwd(),
      path.join(process.cwd(), 'prisma_scripts'),
      path.dirname(schemaPath),
      path.dirname(path.dirname(schemaPath)),
    ]),
  ];
  let loaded:
    | { getDMMF?: (args: { datamodel: string }) => Promise<unknown> }
    | undefined;
  let version: string | undefined;
  let mismatch: string | undefined;
  for (const base of bases) {
    const localRequire = createRequire(path.join(base, 'package.json'));
    let entry: string;
    try {
      entry = localRequire.resolve('@prisma/internals');
    } catch {
      continue;
    }
    try {
      const imported = localRequire(entry);
      loaded = imported.getDMMF ? imported : imported.default;
      try {
        const pkg = JSON.parse(
          await fs.readFile(
            localRequire.resolve('@prisma/internals/package.json'),
            'utf8',
          ),
        );
        version = pkg.version;
        try {
          const prisma = JSON.parse(
            await fs.readFile(
              localRequire.resolve('prisma/package.json'),
              'utf8',
            ),
          );
          if (version !== prisma.version)
            mismatch = `Installed prisma (${prisma.version}) and @prisma/internals (${version}) versions differ.`;
        } catch {
          /* Prisma CLI is optional for this programmatic DMMF gate. */
        }
      } catch {
        /* Package exports can hide package.json; the actual API is still checked. */
      }
      break;
    } catch {
      continue;
    }
  }
  if (!loaded?.getDMMF || mismatch)
    return {
      status: 'blocked',
      version,
      diagnostics: [
        {
          rule_id: 'PSL',
          severity: 'blocked',
          line: 0,
          message:
            mismatch ??
            'Could not load @prisma/internals.getDMMF from this project.',
          suggested_change:
            'Install/use @prisma/internals at exactly your project Prisma version, then rerun. The script never auto-installs packages.',
        },
      ],
    };
  try {
    const raw = await loaded.getDMMF({ datamodel: source });
    const dmmf = raw as {
      datamodel?: { models?: { name: string; fields: { name: string }[] }[] };
    };
    if (!Array.isArray(dmmf?.datamodel?.models))
      throw new Error('Unsupported DMMF return shape');
    const diagnostics: Diagnostic[] = [];
    for (const native of dmmf.datamodel.models) {
      const local = schema.models.find((m) => m.name === native.name);
      if (
        !local ||
        native.fields.some((f) => !local.fields.some((x) => x.name === f.name))
      )
        diagnostics.push({
          rule_id: 'PSL',
          severity: 'blocked',
          model: native.name,
          line: local?.line ?? 0,
          message:
            'The source parser did not recover every field recognized by Prisma; custom checks are incomplete.',
          suggested_change:
            'Use one declaration per logical statement and retain the required inline annotation/skeleton format.',
        });
    }
    return {
      status: diagnostics.length ? 'blocked' : 'passed',
      version,
      diagnostics,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const diagnostics = prismaErrorDiagnostics(message, schema);
    if (diagnostics.some((d) => d.severity === 'error')) {
      diagnostics.push({
        rule_id: 'PSL',
        severity: 'blocked',
        line: 0,
        message:
          'Prisma could not validate the full model graph. Source-based custom checks continued where possible.',
        suggested_change:
          'Fix the Prisma errors and rerun to complete dependent relationship checks.',
      });
      return { status: 'failed', version, diagnostics };
    }
    return { status: 'blocked', version, diagnostics };
  }
}

export function validateSource(
  source: string,
  settings?: unknown,
): { schema: Schema; diagnostics: Diagnostic[] } {
  const { schema, diagnostics } = parseSchema(source);
  // Run independent semantic checks even when annotation/native parsing found issues.
  try {
    diagnostics.push(...validateSchema(schema, settings));
  } catch (error) {
    diagnostics.push({
      rule_id: 'PSL',
      severity: 'blocked',
      line: 0,
      message: `Custom validation could not complete: ${error instanceof Error ? error.message : String(error)}`,
      suggested_change:
        'Correct the reported malformed declaration; do not treat this run as a complete pass.',
    });
  }
  for (const d of diagnostics.filter(
    (d) => d.rule_id === 'PSL' && d.severity === 'error',
  )) {
    const owner = schema.models.find(
      (m) => m.line <= d.line && (m.end_line ?? Infinity) >= d.line,
    );
    if (
      owner &&
      !diagnostics.some(
        (x) => x.severity === 'blocked' && x.model === owner.name,
      )
    )
      diagnostics.push({
        rule_id: 'PSL',
        severity: 'blocked',
        model: owner.name,
        line: owner.line,
        message:
          'Some declarations in this model were not safely interpreted. Dependent checks may be incomplete.',
        suggested_change: 'Correct the parse errors in this model and rerun.',
      });
  }
  return { schema, diagnostics: enrichDiagnostics(schema, diagnostics) };
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      'Usage: npx --prefix prisma_scripts tsx prisma_scripts/validate_primsa_schema.ts [--schema prisma/schema.prisma] [--groups path/to/codegen_groups.config.ts] [--json] [--errors-only]\nDefaults: prisma/schema.prisma and prisma_scripts/codegen_groups.config.ts. Both are always checked.\nRead-only. Exit 0: schema and group checks passed; 1: errors; 2: incomplete/tooling failure.\nUse project-matched @prisma/internals. No application generation is performed.',
    );
    return;
  }
  const options = new Map<string, string | boolean>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (
      !['--schema', '--groups', '--json', '--errors-only'].includes(key) ||
      options.has(key)
    )
      throw new Error(`Unknown or repeated option ${key}.`);
    if (['--json', '--errors-only'].includes(key)) options.set(key, true);
    else {
      const value = args[++i];
      if (!value || value.startsWith('--'))
        throw new Error(`Missing value for ${key}.`);
      options.set(key, value);
    }
  }
  const schemaPath = path.resolve(
    String(options.get('--schema') ?? 'prisma/schema.prisma'),
  );
  const source = await fs.readFile(schemaPath, 'utf8');
  let settings: unknown;
  const configurationErrors: Diagnostic[] = [];
  {
    try {
      const groupPath = path.resolve(
        String(
          options.get('--groups') ?? 'prisma_scripts/codegen_groups.config.ts',
        ),
      );
      const localRequire = createRequire(
        path.join(process.cwd(), 'package.json'),
      );
      const imported = localRequire(groupPath);
      settings = imported.codegenGroups
        ? Object.fromEntries(
            Object.entries(imported).filter(
              ([key]) => !['default', 'module.exports'].includes(key),
            ),
          )
        : imported.default;
      if (!settings)
        throw new Error(
          'Missing named exports codegenGroups, only_documentation and include_documentation.',
        );
      // Module namespaces are copied to plain objects; type-only exports do not appear at runtime.
      settings = { ...(settings as Record<string, unknown>) };
    } catch (error) {
      configurationErrors.push({
        rule_id: 'R29',
        severity: 'blocked',
        line: 0,
        message: `Cannot read required codegen group settings: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }
  const { schema, diagnostics } = validateSource(source, settings);
  diagnostics.push(...configurationErrors);
  const prisma = await runPrismaGate(source, schema, schemaPath);
  const report = buildReport(
    schema,
    diagnostics,
    schemaPath,
    prisma,
    !configurationErrors.length,
  );
  console.log(
    options.has('--json')
      ? JSON.stringify(report, null, 2)
      : renderConsole(report, options.has('--errors-only')),
  );
  process.exitCode =
    report.status === 'failed' ? 1 : report.status === 'incomplete' ? 2 : 0;
}

// Filename-based entry guard supports both ESM and tsx/CommonJS project configurations.
// Importing the exported pure validation functions from a test does not run the CLI.
if (
  process.argv[1] &&
  ['validate_primsa_schema.ts', 'validate_primsa_schema.js'].includes(
    path.basename(process.argv[1]),
  )
) {
  main().catch((error: unknown) => {
    const finding = {
      rule_id: 'INPUT',
      severity: 'blocked',
      line: 0,
      message: error instanceof Error ? error.message : String(error),
    };
    if (process.argv.includes('--json'))
      console.log(
        JSON.stringify(
          { status: 'incomplete', global_diagnostics: [finding] },
          null,
          2,
        ),
      );
    else console.error(`VALIDATION INCOMPLETE\n${finding.message}`);
    process.exitCode = 2;
  });
}
