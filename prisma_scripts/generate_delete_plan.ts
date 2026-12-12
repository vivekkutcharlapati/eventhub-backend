/// <reference types="node" />
/**
 * generate_delete_plan.ts - rules v1.1, ES2021 / CommonJS.
 * Keep the latest validate_primsa_schema.ts beside this script.
 *
 * node --import tsx scripts/generate_delete_plan.ts
 * node --import tsx scripts/generate_delete_plan.ts --force
 * node --import tsx scripts/generate_delete_plan.ts --check
 *
 * Defaults: prisma/schema.prisma -> src/core_table/table_delete_plan.ts.
 * Optional: --schema PATH --out PATH --meta-import MODULE.
 * Generated output imports MYTABLE from metadata and only types from table_config.ts.
 * Generate table_meta_data.ts first. Keep table_config.ts as the hand-maintained helper file.
 *
 * Accepted inline annotations:
 *   @delete_plan_delete | @delete_plan_restrict | @delete_plan_detach
 * All five child classifications are supported; classification never selects action.
 * Inverse to-one and to-many C_ relations are included. FK mappings come from schema.
 * Delete cycles (including self-delete) are errors, never silently truncated.
 * Restrict/detach edges stop traversal; detach needs optional FK/relation and
 * representable reset defaults for all normalized copies.
 *
 * This generates plans, not a deletion executor. Adapt delete_utils to the new
 * node fields and provider-neutral file mappings before using the generated plans.
 * File cleanup and cache invalidation are post-commit executor responsibilities.
 * No database connection, SQL execution, file deletion or cache reset occurs here.
 *
 * Exit 0: generated/unchanged/explicit skip; 1: schema/plan errors or stale --check;
 * 2: incomplete tooling/input/I/O. Invalid inputs preserve existing output.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import {
  ann,
  attr,
  relation,
  databaseName,
  literalDefault,
  DELETE_PLANS,
  validateSource,
  runPrismaGate,
  buildReport,
  renderConsole,
} from './validate_primsa_schema';
import type {
  Schema,
  Model,
  Field,
  Json,
  Diagnostic,
} from './validate_primsa_schema';
const OUTPUT_PATH = 'src/core_table/table_delete_plan.ts';
const TABLE_META_IMPORT = './table_meta_data';
export type DeletePlanAction = 'delete' | 'detach' | 'restrict';
export type DeleteEdge = {
  relation_name: string;
  child_model: string;
  child_key: string;
  reference_key: string;
  action: DeletePlanAction;
  detach_data?: Record<string, Json>;
};
export type DeleteGraph = {
  model_order: string[];
  edges: Record<string, DeleteEdge[]>;
};
export type DeletePlanAnalysis = {
  graph: DeleteGraph;
  diagnostics: Diagnostic[];
};
/** Call after schema validation. All errors are collected before output is written. */
export function analyseDeletePlans(schema: Schema): DeletePlanAnalysis {
  const models = new Map(schema.models.map((model) => [model.name, model]));
  const graph: DeleteGraph = { model_order: [], edges: {} };
  const diagnostics: Diagnostic[] = [];
  const error = (message: string, model: Model, field?: Field) =>
    diagnostics.push({
      rule_id: 'DELETE_PLAN',
      severity: 'error',
      model: model.name,
      field_or_relation: field?.name,
      line: field?.line ?? model.line,
      message,
      suggested_change:
        'Correct the relation/delete contract; no partial plan will be generated.',
    });
  for (const model of schema.models) {
    graph.edges[model.name] = [];
    if (databaseName(model) !== model.name || attr(model, 'schema'))
      error(
        'The current compact table config requires physical model names in the default schema; renamed @@map/@@schema needs an explicitly extended SQL contract.',
        model,
      );
    for (const field of model.fields)
      if (databaseName(field) !== field.name)
        error(
          'Renamed @map columns are not supported by the current compact table-config/SQL contract.',
          model,
          field,
        );
    for (const child of model.fields.filter(
      (field) => models.has(field.type) && !relation(field).fields.length,
    )) {
      if (!child.name.startsWith('C_')) {
        error('Expected a C_ inverse child relation.', model, child);
        continue;
      }
      const actions = DELETE_PLANS.filter((action) =>
        ann(child, `delete_plan_${action}`),
      );
      if (actions.length !== 1) {
        error('Exactly one delete-plan annotation is required.', model, child);
        continue;
      }
      const childModel = models.get(child.type)!;
      const parentRelations = childModel.fields.filter(
        (field) =>
          field.type === model.name &&
          relation(field).fields.length &&
          relation(field).name === relation(child).name,
      );
      if (parentRelations.length !== 1) {
        error(
          'Cannot resolve exactly one inverse parent relation.',
          model,
          child,
        );
        continue;
      }
      const parent = parentRelations[0];
      const mapping = relation(parent);
      const pk = model.fields.find((field) => attr(field, 'id'));
      if (
        mapping.fields.length !== 1 ||
        mapping.references.length !== 1 ||
        !pk ||
        mapping.references[0] !== pk.name
      ) {
        error(
          'A single foreign key referencing the parent primary key is required.',
          model,
          child,
        );
        continue;
      }
      const fk = childModel.fields.find(
        (field) => field.name === mapping.fields[0],
      );
      if (!fk) {
        error('The inverse foreign-key field is missing.', model, child);
        continue;
      }
      const edge: DeleteEdge = {
        relation_name: child.name,
        child_model: childModel.name,
        child_key: fk.name,
        reference_key: mapping.references[0],
        action: actions[0],
      };
      if (edge.action === 'detach') {
        if (!parent.optional || !fk.optional) {
          error(
            'Detach requires an optional parent relation and nullable foreign key.',
            model,
            child,
          );
          continue;
        }
        edge.detach_data = { [fk.name]: null };
        const normalized = childModel.fields.filter((field) => {
          const from = ann(field, 'normalise_from');
          return typeof from === 'string' && from.startsWith(`${parent.name}.`);
        });
        for (const field of normalized) {
          const fallback = literalDefault(field);
          if (fallback.present && fallback.value !== undefined)
            edge.detach_data[field.name] = fallback.value;
          else if (!attr(field, 'default') && field.optional)
            edge.detach_data[field.name] = null;
          else
            error(
              `Cannot encode detach reset for ${childModel.name}.${field.name}: use a literal default or nullable storage without a default. Dynamic defaults require an explicit executor policy.`,
              model,
              child,
            );
        }
      }
      graph.edges[model.name].push(edge);
    }
  }
  // Only delete edges create dependencies. Shared descendants are declared once.
  const state = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];
  const pathEdges: string[] = [];
  const visit = (name: string): void => {
    if (state.get(name) === 'done') return;
    state.set(name, 'visiting');
    stack.push(name);
    for (const edge of graph.edges[name]) {
      if (edge.action !== 'delete') continue;
      const label = `${name}.${edge.relation_name}`;
      if (state.get(edge.child_model) === 'visiting') {
        const start = stack.indexOf(edge.child_model);
        error(
          `Recursive delete cycle: ${[...pathEdges.slice(start), label, edge.child_model].join(' -> ')}. This finite-plan executor contract cannot expand cycles. Choose restrict/detach only if that matches the intended behavior, or implement a row-aware recursive executor before allowing this plan.`,
          models.get(name)!,
          models
            .get(name)!
            .fields.find((field) => field.name === edge.relation_name),
        );
        continue;
      }
      pathEdges.push(label);
      visit(edge.child_model);
      pathEdges.pop();
    }
    stack.pop();
    state.set(name, 'done');
    graph.model_order.push(name);
  };
  for (const model of schema.models) visit(model.name);
  return { graph, diagnostics };
}
function renderNode(edge: DeleteEdge): string[] {
  const lines = [
    `    ${JSON.stringify(edge.relation_name)}: {`,
    `      action: ${JSON.stringify(edge.action)},`,
    `      child_model: ${JSON.stringify(edge.child_model)},`,
    `      child_key: ${JSON.stringify(edge.child_key)},`,
    `      reference_key: ${JSON.stringify(edge.reference_key)},`,
  ];
  if (edge.detach_data)
    lines.push(`      detach_data: ${JSON.stringify(edge.detach_data)},`);
  if (edge.action === 'delete')
    lines.push(`      children: ${edge.child_model}_DP.plan,`);
  lines.push('    },');
  return lines;
}
/** A validated acyclic graph is required. Children are declared before parents. */
export function renderDeletePlans(
  schema: Schema,
  metaImport = TABLE_META_IMPORT,
): string {
  if (!metaImport.trim() || /[\r\n\0]/.test(metaImport))
    throw new Error(
      'meta-import must be a nonempty module specifier without line breaks.',
    );
  const { graph, diagnostics } = analyseDeletePlans(schema);
  if (diagnostics.length)
    throw new Error(
      diagnostics
        .map((d) => `${d.model}.${d.field_or_relation ?? ''}: ${d.message}`)
        .join('\n'),
    );
  const fingerprint = createHash('sha256')
    .update(schema.source)
    .update('\n')
    .update(metaImport)
    .digest('hex');
  const header = `// Generated by generate_delete_plan.ts. Do not edit manually.
// Rules v1.1. Schema/options SHA-256: ${fingerprint}
// Regenerate table_meta_data.ts and this file from the same schema.
import { MYTABLE } from ${JSON.stringify(metaImport)};
import type { ModelName, DefinedDeletePlan } from './table_config';
`;
  const declarations = graph.model_order.map((name) => {
    const edges = graph.edges[name];
    return [
      `export const ${name}_DP = {`,
      `  model: ${JSON.stringify(name)},`,
      `  primary_key: MYTABLE.${name}.primary_key,`,
      `  file_keys: MYTABLE.${name}.file_keys,`,
      edges.length ? '  plan: {' : '  plan: {},',
      ...edges.flatMap(renderNode),
      ...(edges.length ? ['  },'] : []),
      `} as const satisfies DefinedDeletePlan<${JSON.stringify(name)}>;`,
    ].join('\n');
  });
  const registry = `export const DELETE_PLANS = {\n${schema.models.map((model) => `  ${JSON.stringify(model.name)}: ${model.name}_DP,`).join('\n')}\n} as const satisfies Record<ModelName, DefinedDeletePlan>;\n`;
  return header + '\n' + declarations.join('\n\n') + '\n\n' + registry;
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
      'Usage: node --import tsx scripts/generate_delete_plan.ts [--schema prisma/schema.prisma] [--out src/core_table/table_delete_plan.ts] [--meta-import ./table_meta_data] [--force | --check]',
    );
    return;
  }
  const options = new Map<string, string | boolean>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (
      !['--schema', '--out', '--meta-import', '--force', '--check'].includes(
        key,
      ) ||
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
  const outputPath = path.resolve(String(options.get('--out') ?? OUTPUT_PATH));
  const metaImport = String(options.get('--meta-import') ?? TABLE_META_IMPORT);
  const scriptPath = path.resolve(process.argv[1]);
  const canonicalOutput = await canonicalPath(outputPath);
  for (const file of [
    schemaPath,
    scriptPath,
    path.join(path.dirname(scriptPath), 'validate_primsa_schema.ts'),
    path.join(path.dirname(scriptPath), 'validate_primsa_schema.js'),
    path.resolve('src/core_table/table_config.ts'),
    path.resolve('src/core_table/table_meta_data.ts'),
  ]) {
    if (canonicalOutput === (await canonicalPath(file)))
      throw new Error(
        'Output must not overwrite the schema, validator, generator or table config.',
      );
  }
  const source = await fs.readFile(schemaPath, 'utf8');
  const { schema, diagnostics } = validateSource(source);
  const prisma = await runPrismaGate(source, schema, schemaPath);
  // Run extra plan checks only after basic schema interpretation is valid.
  if (
    !diagnostics.some(
      (d) => d.severity === 'error' || d.severity === 'blocked',
    ) &&
    prisma.status === 'passed'
  )
    diagnostics.push(...analyseDeletePlans(schema).diagnostics);
  const report = buildReport(schema, diagnostics, schemaPath, prisma, false);
  console.log(renderConsole(report));
  if (report.status !== 'passed') {
    process.exitCode = report.status === 'failed' ? 1 : 2;
    return;
  }
  const rendered = renderDeletePlans(schema, metaImport);
  const existing = await readIfExists(outputPath);
  if (options.has('--check')) {
    if (existing !== rendered) {
      console.error(`Delete plans are missing or stale: ${outputPath}`);
      process.exitCode = 1;
    } else console.log(`Delete plans are current: ${outputPath}`);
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
  console.log(`Generated ${schema.models.length} delete plans: ${outputPath}`);
}
if (
  process.argv[1] &&
  ['generate_delete_plan.ts', 'generate_delete_plan.js'].includes(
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
