/// <reference types="node" />

/**
 * Generates codegen_configs.ts from manual group settings and Prisma annotations.
 * Keep the current validate_primsa_schema.ts beside this script.
 * ES2021 / CommonJS; run with the project's tsx and matched @prisma/internals.
 *
 * npx --prefix prisma_scripts tsx prisma_scripts/generate_codegen_configs.ts
 * npx --prefix prisma_scripts tsx prisma_scripts/generate_codegen_configs.ts --force
 * npx --prefix prisma_scripts tsx prisma_scripts/generate_codegen_configs.ts --check
 * npx --prefix prisma_scripts tsx prisma_scripts/generate_codegen_configs.ts --schema prisma/schema.prisma --groups prisma_scripts/codegen_groups.config.ts --out prisma_scripts/codegen_configs.ts
 *
 * Only configuration is generated. No controller, service, Zod, or delete-plan generation.
 * All groups and both documentation flags are preserved for later generators.
 * Import depth is derived from code_path by controller/service generators.
 * Exit 0: success/unchanged/explicit skip; 1: validation failure/stale --check;
 * 2: tooling/input/I/O failure. Invalid input never overwrites existing output.
 * --groups loads trusted local executable TS/JS configuration.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import {
  ann,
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
  GroupSettings,
  CodegenGroupConfig,
} from './validate_primsa_schema';

export type CodegenConfig = CodegenGroupConfig & {
  table_name_array: string[];
  child_link_table_name_array: string[];
  child_file_table_name_array: string[];
  child_direct_table_name_array: string[];
  child_history_table_name_array: string[];
  child_other_table_name_array: string[];
};
export type GeneratedCodegenSettings = {
  only_documentation: boolean;
  include_documentation: boolean;
  codegenConfigs: Record<string, CodegenConfig>;
};

const CHILD_ARRAYS = {
  link: 'child_link_table_name_array',
  file: 'child_file_table_name_array',
  direct: 'child_direct_table_name_array',
  history: 'child_history_table_name_array',
  other: 'child_other_table_name_array',
} as const;

/** Validate settings/schema first. Preserves group, model and relation declaration order. */
export function buildCodegenConfigs(
  schema: Schema,
  settings: GroupSettings,
): GeneratedCodegenSettings {
  const issues = validateSchema(schema, settings);
  if (issues.length)
    throw new Error(
      issues
        .map((issue) => `${issue.model ?? 'Groups'}: ${issue.message}`)
        .join('\n'),
    );
  const codegenConfigs: Record<string, CodegenConfig> = {};
  const modelNames = new Set(schema.models.map((model) => model.name));
  const groupsByFileName = new Map<string, string>();

  for (const [key, group] of Object.entries(settings.codegenGroups)) {
    if (groupsByFileName.has(group.file_name))
      throw new Error(`Duplicate group file_name: ${group.file_name}`);
    groupsByFileName.set(group.file_name, key);
    codegenConfigs[key] = {
      code_path: group.code_path,
      documentation_path: group.documentation_path,
      file_name: group.file_name,
      table_name_array: [],
      child_link_table_name_array: [],
      child_file_table_name_array: [],
      child_direct_table_name_array: [],
      child_history_table_name_array: [],
      child_other_table_name_array: [],
    };
  }

  const models = new Map(schema.models.map((model) => [model.name, model]));
  const groupModels = new Map<string, Set<string>>();
  for (const model of schema.models) {
    const fileName = ann(model, 'codegen');
    if (fileName === undefined) continue;
    const key = groupsByFileName.get(String(fileName));
    if (key === undefined)
      throw new Error(
        `${model.name}: unknown @codegen group ${String(fileName)}.`,
      );
    codegenConfigs[key].table_name_array.push(model.name);
  }
  const visit = (modelName: string, key: string) => {
    const visited = groupModels.get(key) ?? new Set<string>();
    groupModels.set(key, visited);
    if (visited.has(modelName)) return;
    visited.add(modelName);
    const model = models.get(modelName)!;
    for (const field of model.fields) {
      if (!modelNames.has(field.type) || relation(field).fields.length > 0)
        continue;
      const kinds = CHILD_KINDS.filter((kind) =>
        ann(field, `generate_child_${kind}_schema`),
      );
      if (!field.name.startsWith('C_') || kinds.length !== 1)
        throw new Error(
          `${model.name}.${field.name}: invalid child classification.`,
        );
      const kind = kinds[0];
      const entry = `${model.name}.${field.type}`;
      const list = codegenConfigs[key][CHILD_ARRAYS[kind]];
      if (!list.includes(entry)) list.push(entry);
      if (kind !== 'other') visit(field.type, key);
    }
  };
  for (const model of schema.models) {
    const fileName = ann(model, 'codegen');
    if (fileName !== undefined)
      visit(model.name, groupsByFileName.get(String(fileName))!);
  }

  return {
    only_documentation: settings.only_documentation,
    include_documentation: settings.include_documentation,
    codegenConfigs,
  };
}

/** Deterministic output: source/schema hash, no wall-clock timestamp or absolute paths. */
export function renderCodegenConfigs(
  schema: Schema,
  settings: GroupSettings,
): string {
  const generated = buildCodegenConfigs(schema, settings);
  const fingerprint = createHash('sha256')
    .update(schema.source)
    .update('\n')
    .update(JSON.stringify(generated))
    .digest('hex');
  return `// Generated by generate_codegen_configs.ts. Do not edit manually.
// Edit codegen_groups.config.ts and Prisma annotations, then regenerate.
// Schema/settings SHA-256: ${fingerprint}

export type CodegenConfig = {
  code_path: string;
  documentation_path: string;
  file_name: string;
  table_name_array: string[];
  child_link_table_name_array: string[];
  child_file_table_name_array: string[];
  child_direct_table_name_array: string[];
  child_history_table_name_array: string[];
  child_other_table_name_array: string[];
};

export const only_documentation = ${generated.only_documentation};
export const include_documentation = ${generated.include_documentation};

export const codegenConfigs = ${JSON.stringify(generated.codegenConfigs, null, 2)} satisfies Record<string, CodegenConfig>;

export type CodegenConfigName = keyof typeof codegenConfigs;
`;
}

/** Uses the same named-export/default-object conventions as the schema validator CLI. */
export async function loadCodegenGroups(file: string): Promise<unknown> {
  const configPath = path.resolve(file);
  await fs.access(configPath);
  const localRequire = createRequire(path.join(process.cwd(), 'package.json'));
  const imported = localRequire(configPath);
  const namespace = imported?.codegenGroups
    ? Object.fromEntries(
        Object.entries(imported).filter(
          ([key]) => !['default', 'module.exports', '__esModule'].includes(key),
        ),
      )
    : imported?.default;
  if (!namespace || typeof namespace !== 'object' || Array.isArray(namespace)) {
    throw new Error(
      'Group settings must export codegenGroups, only_documentation and include_documentation (or a default object containing them).',
    );
  }
  return { ...namespace };
}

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

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(
      'Usage: npx --prefix prisma_scripts tsx prisma_scripts/generate_codegen_configs.ts [--schema prisma/schema.prisma] [--groups prisma_scripts/codegen_groups.config.ts] [--out prisma_scripts/codegen_configs.ts] [--force | --check]',
    );
    return;
  }
  const options = new Map<string, string | boolean>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (
      !['--schema', '--groups', '--out', '--force', '--check'].includes(key) ||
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
  const groupsPath = path.resolve(
    String(
      options.get('--groups') ?? 'prisma_scripts/codegen_groups.config.ts',
    ),
  );
  const outputPath = path.resolve(
    String(options.get('--out') ?? 'prisma_scripts/codegen_configs.ts'),
  );
  const scriptPath = path.resolve(process.argv[1]);
  const protectedFiles = [
    schemaPath,
    groupsPath,
    scriptPath,
    path.join(path.dirname(scriptPath), 'validate_primsa_schema.ts'),
    path.join(path.dirname(scriptPath), 'validate_primsa_schema.js'),
  ];
  const canonicalOutput = await canonicalPath(outputPath);
  for (const file of protectedFiles)
    if (canonicalOutput === (await canonicalPath(file)))
      throw new Error(
        'Output must not overwrite an input file or either script.',
      );

  const source = await fs.readFile(schemaPath, 'utf8');
  const settings = await loadCodegenGroups(groupsPath);
  const { schema, diagnostics } = validateSource(source, settings);
  const prisma = await runPrismaGate(source, schema, schemaPath);
  const report = buildReport(schema, diagnostics, schemaPath, prisma, true);
  console.log(renderConsole(report));
  if (report.status !== 'passed') {
    process.exitCode = report.status === 'failed' ? 1 : 2;
    return;
  }

  const typedSettings = settings as GroupSettings;
  const generated = buildCodegenConfigs(schema, typedSettings);
  const rendered = renderCodegenConfigs(schema, typedSettings);
  const existing = await readIfExists(outputPath);
  if (options.has('--check')) {
    if (existing !== rendered) {
      console.error(`Codegen config is missing or stale: ${outputPath}`);
      process.exitCode = 1;
    } else console.log(`Codegen config is current: ${outputPath}`);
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
  for (const [key, config] of Object.entries(generated.codegenConfigs)) {
    const childCount = Object.values(CHILD_ARRAYS).reduce(
      (count, property) => count + config[property].length,
      0,
    );
    console.log(
      `${key}: ${config.table_name_array.length} main tables, ${childCount} child relations`,
    );
    if (!config.table_name_array.length)
      console.log(
        `  No models marked @codegen ${config.file_name}; empty arrays retained.`,
      );
  }
  console.log(`Generated: ${outputPath}`);
}

if (
  process.argv[1] &&
  ['generate_codegen_configs.ts', 'generate_codegen_configs.js'].includes(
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
