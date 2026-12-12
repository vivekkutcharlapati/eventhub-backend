/// <reference types="node" />
/**
 * generate_table_meta.ts - compact runtime table configuration, rules v1.1.
 * Keep validate_primsa_schema.ts beside this script. Both target ES2021/CommonJS.
 *
 * node --import tsx scripts/generate_table_meta.ts
 * node --import tsx scripts/generate_table_meta.ts --force
 * node --import tsx scripts/generate_table_meta.ts --schema prisma/schema.prisma --out src/core_table/table_meta_data.ts
 * node --import tsx scripts/generate_table_meta.ts --check
 *
 * Uses the validator's single parser and the project-matched Prisma getDMMF gate.
 * Validates all models; no generation group controls apply to shared runtime metadata.
 * Existing output is skipped unless --force. --check verifies deterministic output without writing.
 * Exit 0: generated/unchanged/skipped; 1: invalid schema, unsupported compact mapping,
 * or stale --check output; 2: missing tools, filesystem error, or incomplete validation.
 *
 * No DB access. No deletion plans, Zod, cache, history or CRUD implementations are emitted.
 * Compact raw-SQL metadata assumes physical table/column names equal Prisma names.
 * Renaming @map/@@map or @@schema is refused, not silently ignored.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import {
  ann,
  attr,
  databaseName,
  relation,
  relationScalarSuffix,
  modelOrderBy,
  validateSource,
  runPrismaGate,
  buildReport,
  renderConsole,
} from './validate_primsa_schema';
import type {
  Schema,
  Model,
  OrderByEntry,
  Diagnostic,
} from './validate_primsa_schema';
export type FileKeyMeta = { key_field: string; provider_field: string };
export type UpdateJoinMeta = {
  /** Exact C_Model[_Purpose] relation field name, not an SQL table identifier. */
  table_name: string;
  /** Exact scalar suffix, without its leading underscore. */
  suffix: string;
};
export type TableMeta = {
  primary_key: string;
  fields_list: string[];
  find_ignore_fields: string[];
  search_list: string[];
  parents_list: string[];
  child_list: string[];
  date_fields: string[];
  date_time_fields: string[];
  time_fields: string[];
  order_by: OrderByEntry[];
  file_keys: FileKeyMeta[];
  join_fields: string[];
  join_details: Record<string, string[]>;
  update_joins: UpdateJoinMeta[];
};
/** Returns limitations of this compact representation separately from schema-rule errors. */
export function compactMetadataDiagnostics(schema: Schema): Diagnostic[] {
  const findings: Diagnostic[] = [];
  for (const model of schema.models) {
    if (databaseName(model) !== model.name || attr(model, 'schema'))
      findings.push({
        rule_id: 'META',
        severity: 'error',
        model: model.name,
        line: model.line,
        message:
          'Compact metadata requires the physical table name to equal the Prisma model name in the default database schema.',
        suggested_change:
          'Use matching physical names, or explicitly extend the metadata/SQL consumer contract before generating.',
      });
    for (const field of model.fields)
      if (databaseName(field) !== field.name)
        findings.push({
          rule_id: 'META',
          severity: 'error',
          model: model.name,
          field_or_relation: field.name,
          line: field.line,
          message:
            'A renamed @map column cannot be represented by this compact metadata contract.',
          suggested_change:
            'Use matching physical names, or explicitly extend the metadata/SQL consumer contract before generating.',
        });
  }
  return findings;
}
/** Pure generation. The caller must run source validation and the Prisma gate first. */
export function buildTableMeta(schema: Schema): Record<string, TableMeta> {
  const models = new Map(schema.models.map((m) => [m.name, m]));
  const primaryKey = (m: Model) => {
    const fields = m.fields.filter((f) => attr(f, 'id'));
    if (fields.length !== 1)
      throw new Error(`${m.name}: expected one validated primary key.`);
    return fields[0].name;
  };
  const result: Record<string, TableMeta> = {};
  for (const model of schema.models) {
    const scalars = model.fields.filter((f) => !models.has(f.type));
    const parents = model.fields.filter(
      (f) => models.has(f.type) && relation(f).fields.length > 0,
    );
    const children = model.fields.filter(
      (f) => models.has(f.type) && relation(f).fields.length === 0,
    );
    const joinFields = scalars
      .filter((f) => ann(f, 'join_direct') || ann(f, 'join_details'))
      .map((f) => f.name);
    const files = scalars
      .filter((f) => ann(f, 'file_key'))
      .map((f) => {
        const provider =
          f.name === 'file_key'
            ? 'file_provider'
            : f.name.slice(0, -4) + '_file_provider';
        if (
          !scalars.some((p) => p.name === provider && p.type === 'FileProvider')
        )
          throw new Error(
            `${model.name}.${f.name}: missing validated provider field ${provider}.`,
          );
        return { key_field: f.name, provider_field: provider };
      });
    const updateJoins: UpdateJoinMeta[] = [];
    if (joinFields.length)
      for (const child of children) {
        const childModel = models.get(child.type)!;
        const inverse = childModel.fields.filter(
          (p) =>
            p.type === model.name &&
            relation(p).fields.length &&
            relation(p).name === relation(child).name,
        );
        if (inverse.length !== 1)
          throw new Error(
            `${model.name}.${child.name}: cannot resolve exactly one inverse parent.`,
          );
        const suffix = relationScalarSuffix(inverse[0], primaryKey(model));
        if (suffix === undefined)
          throw new Error(
            `${model.name}.${child.name}: invalid scalar suffix.`,
          );
        updateJoins.push({ table_name: child.name, suffix });
      }
    result[model.name] = {
      primary_key: primaryKey(model),
      fields_list: scalars.map((f) => f.name),
      find_ignore_fields: scalars
        .filter((f) => ann(f, 'find_ignore'))
        .map((f) => f.name),
      search_list: scalars.filter((f) => ann(f, 'search')).map((f) => f.name),
      parents_list: parents.map((f) => f.name),
      child_list: children.map((f) => f.name),
      date_fields: scalars.filter((f) => ann(f, 'date')).map((f) => f.name),
      date_time_fields: scalars
        .filter((f) => ann(f, 'date_time'))
        .map((f) => f.name),
      time_fields: scalars.filter((f) => ann(f, 'time')).map((f) => f.name),
      order_by: modelOrderBy(model, schema),
      file_keys: files,
      join_fields: joinFields,
      join_details: Object.fromEntries(
        scalars
          .filter((field) => ann(field, 'join_details'))
          .map((field) => [
            field.name,
            String(ann(field, 'join_details'))
              .split(',')
              .map((source) => source.trim()),
          ]),
      ),
      update_joins: updateJoins,
    };
  }
  return result;
}
export function renderTableMeta(schema: Schema): string {
  const meta = buildTableMeta(schema);
  const hash = createHash('sha256').update(schema.source).digest('hex');
  return `// Generated by generate_table_meta.ts. Do not edit manually.
// Rules v1.1. Schema SHA-256: ${hash}
import type { TableMeta } from './table_config';

export const MYTABLE = ${JSON.stringify(meta, null, 2)} as const satisfies Record<string, TableMeta>;
`;
}

async function readIfExists(file: string): Promise<string | undefined> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      'Usage: node --import tsx scripts/generate_table_meta.ts [--schema prisma/schema.prisma] [--out src/core_table/table_meta_data.ts] [--force | --check]',
    );
    return;
  }
  const options = new Map<string, string | boolean>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (
      !['--schema', '--out', '--force', '--check'].includes(key) ||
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
    String(options.get('--out') ?? 'src/core_table/table_meta_data.ts'),
  );
  if (
    outputPath === schemaPath ||
    outputPath === path.resolve(process.argv[1]) ||
    outputPath === path.resolve('src/core_table/table_config.ts') ||
    outputPath === path.resolve('src/core_table/table_delete_plan.ts')
  )
    throw new Error('Output must not overwrite the schema or generator.');
  const source = await fs.readFile(schemaPath, 'utf8');
  const { schema, diagnostics } = validateSource(source);
  const prisma = await runPrismaGate(source, schema, schemaPath);
  const report = buildReport(schema, diagnostics, schemaPath, prisma, false);
  console.log(renderConsole(report));
  if (report.status !== 'passed') {
    process.exitCode = report.status === 'failed' ? 1 : 2;
    return;
  }
  const compactIssues = compactMetadataDiagnostics(schema);
  if (compactIssues.length) {
    for (const d of compactIssues)
      console.error(
        `[META] ${d.model}${d.field_or_relation ? '.' + d.field_or_relation : ''} (line ${d.line}): ${d.message}`,
      );
    process.exitCode = 1;
    return;
  }
  const rendered = renderTableMeta(schema);
  const existing = await readIfExists(outputPath);
  if (options.has('--check')) {
    if (existing !== rendered) {
      console.error(`Metadata is missing or stale: ${outputPath}`);
      process.exitCode = 1;
    } else console.log(`Metadata is current: ${outputPath}`);
    return;
  }
  if (existing === rendered) {
    console.log(`Unchanged: ${outputPath}`);
    return;
  }
  if (existing !== undefined && !options.has('--force')) {
    console.log(
      `Skipped existing output: ${outputPath}\nUse --force to replace it, or --check to detect stale output.`,
    );
    return;
  }
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const tempPath = outputPath + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(tempPath, rendered, { encoding: 'utf8', flag: 'wx' });
    // link provides no-clobber creation when --force was not requested.
    if (options.has('--force')) await fs.rename(tempPath, outputPath);
    else await fs.link(tempPath, outputPath);
  } finally {
    await fs.unlink(tempPath).catch((error) => {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    });
  }
  console.log(
    `Generated ${schema.models.length} model configurations: ${outputPath}`,
  );
}
if (
  process.argv[1] &&
  ['generate_table_meta.ts', 'generate_table_meta.js'].includes(
    path.basename(process.argv[1]),
  )
) {
  main().catch((error) => {
    console.error(
      `GENERATION INCOMPLETE: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 2;
  });
}
