import { getTableMeta } from 'src/core_table/table_config';
import type {
  ModelName,
  DefinedDeletePlan,
  DeletePlan,
  DeletePlanNode,
} from 'src/core_table/table_config';
import type {
  StorageDeleteFile,
  StorageDeleteResult,
} from 'src/core/core_storage_file/core_storage_file_custom.service';

// Models
export type RestrictViolation = {
  path: string;
  table_name: ModelName;
  count: number;
};
export type DeleteAffectedRows = {
  model: ModelName;
  action: 'delete' | 'detach';
  ids: string[];
};
export type DeleteExecuteResult = {
  status: boolean;
  message: string;
  error: string;
  affected_rows: DeleteAffectedRows[];
  restrict_violations: RestrictViolation[];
  storage_result?: StorageDeleteResult;
};
export type ExecuteDeletePlanParams<M extends ModelName> = {
  prisma: any;
  storage: {
    delete_files(
      files: readonly StorageDeleteFile[],
    ): Promise<StorageDeleteResult>;
  };
  id: string;
  defined_plan: DefinedDeletePlan<M>;
  display_name?: string;
  batch_size?: number;
  transaction_timeout_ms?: number;
};
type DetachWork = { node: DeletePlanNode; ids: string[] };

// Common Methods
const q = (name: string): string => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
    throw new Error('Invalid SQL identifier.');
  return `"${name}"`;
};
const chunks = <T>(values: T[], size: number): T[][] => {
  const result: T[][] = [];
  for (let i = 0; i < values.length; i += size)
    result.push(values.slice(i, i + size));
  return result;
};
const error_message = (error: unknown): string =>
  error instanceof Error ? error.message : 'Database deletion failed.';

const validate_plan = (
  model: ModelName,
  plan: DeletePlan,
  stack: Set<ModelName> = new Set(),
): void => {
  if (stack.has(model))
    throw new Error('Delete plan contains a recursive delete cycle.');
  stack.add(model);
  const parent = getTableMeta(model);
  for (const [relation, node] of Object.entries(plan)) {
    if (!parent.child_list.includes(relation))
      throw new Error(`Unknown delete relation: ${model}.${relation}.`);
    const child = getTableMeta(node.child_model);
    if (
      node.reference_key !== parent.primary_key ||
      !child.fields_list.includes(node.child_key)
    )
      throw new Error(`Invalid delete mapping: ${model}.${relation}.`);
    if (!['delete', 'restrict', 'detach'].includes(node.action))
      throw new Error('Invalid delete action.');
    if (node.action === 'detach') {
      if (!node.detach_data || node.detach_data[node.child_key] !== null)
        throw new Error(`Detach must clear ${node.child_key}.`);
      for (const field of Object.keys(node.detach_data)) {
        if (!child.fields_list.includes(field) || field === child.primary_key)
          throw new Error(
            `Invalid detach field: ${node.child_model}.${field}.`,
          );
      }
    }
    if (node.action === 'delete')
      validate_plan(node.child_model, node.children ?? {}, stack);
  }
  stack.delete(model);
};

const lock_ids = async (
  tx: any,
  model: ModelName,
  field: string,
  ids: string[],
  size: number,
): Promise<string[]> => {
  const primary_key = getTableMeta(model).primary_key;
  const result: string[] = [];
  for (const batch of chunks(ids, size)) {
    const rows: { id: string }[] = await tx.$queryRawUnsafe(
      `SELECT ${q(primary_key)}::text AS id FROM ${q(model)} WHERE ${q(field)} = ANY($1::uuid[]) ORDER BY ${q(primary_key)} FOR UPDATE`,
      batch,
    );
    result.push(...rows.map((row) => row.id));
  }
  return [...new Set(result)];
};

const collect_files = async (
  tx: any,
  model: ModelName,
  ids: string[],
  size: number,
): Promise<StorageDeleteFile[]> => {
  const meta = getTableMeta(model);
  const files: StorageDeleteFile[] = [];
  if (!meta.file_keys.length) return files;
  const columns = [
    ...new Set(
      meta.file_keys.flatMap((file) => [file.key_field, file.provider_field]),
    ),
  ];
  for (const batch of chunks(ids, size)) {
    const rows: Record<string, any>[] = await tx.$queryRawUnsafe(
      `SELECT ${columns.map(q).join(', ')} FROM ${q(model)} WHERE ${q(meta.primary_key)} = ANY($1::uuid[])`,
      batch,
    );
    for (const row of rows)
      for (const mapping of meta.file_keys) {
        const key = row[mapping.key_field];
        if (typeof key === 'string' && key.trim())
          files.push({
            file_key: key,
            file_provider: row[mapping.provider_field],
          });
      }
  }
  return files;
};

// Delete Method
export const execute_delete_plan = async <M extends ModelName>({
  prisma,
  storage,
  id,
  defined_plan,
  display_name,
  batch_size = 1000,
  transaction_timeout_ms = 30000,
}: ExecuteDeletePlanParams<M>): Promise<DeleteExecuteResult> => {
  const name = display_name || defined_plan.model;
  const failure = (
    message: string,
    error: string = '',
    violations: RestrictViolation[] = [],
  ): DeleteExecuteResult => ({
    status: false,
    message,
    error,
    affected_rows: [],
    restrict_violations: violations,
  });
  try {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      )
    )
      return failure('Invalid UUID format.');
    if (!Number.isInteger(batch_size) || batch_size < 1 || batch_size > 10000)
      return failure('Batch size must be an integer from 1 to 10000.');
    if (!Number.isInteger(transaction_timeout_ms) || transaction_timeout_ms < 1)
      return failure('Transaction timeout must be a positive integer.');
    if (
      defined_plan.primary_key !== getTableMeta(defined_plan.model).primary_key
    )
      return failure('Delete plan and table metadata do not match.');
    validate_plan(defined_plan.model, defined_plan.plan);

    let committed: {
      files: StorageDeleteFile[];
      affected_rows: DeleteAffectedRows[];
    } | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const violations: RestrictViolation[] = [];
      try {
        committed = await prisma.$transaction(
          async (tx: any) => {
            const root_ids = await lock_ids(
              tx,
              defined_plan.model,
              defined_plan.primary_key,
              [id],
              batch_size,
            );
            if (!root_ids.length) return null;
            const visited = new Map<ModelName, Set<string>>();
            const delete_work: { model: ModelName; ids: string[] }[] = [];
            const detach_work: DetachWork[] = [];

            const discover = async (
              model: ModelName,
              ids: string[],
              plan: DeletePlan,
              path: string[],
            ): Promise<void> => {
              const seen = visited.get(model) ?? new Set<string>();
              const fresh_ids = ids.filter((value) => !seen.has(value));
              fresh_ids.forEach((value) => seen.add(value));
              visited.set(model, seen);
              if (!fresh_ids.length) return;
              for (const [relation, node] of Object.entries(plan)) {
                const current_path = [...path, relation];
                if (node.action === 'restrict') {
                  let count = 0;
                  for (const batch of chunks(fresh_ids, batch_size)) {
                    const rows: { count: bigint | number | string }[] =
                      await tx.$queryRawUnsafe(
                        `SELECT COUNT(*) AS count FROM ${q(node.child_model)} WHERE ${q(node.child_key)} = ANY($1::uuid[])`,
                        batch,
                      );
                    count += Number(rows[0]?.count ?? 0);
                  }
                  if (count)
                    violations.push({
                      path: current_path.join(' -> '),
                      table_name: node.child_model,
                      count,
                    });
                  continue;
                }
                const child_ids = await lock_ids(
                  tx,
                  node.child_model,
                  node.child_key,
                  fresh_ids,
                  batch_size,
                );
                if (node.action === 'detach')
                  detach_work.push({ node, ids: child_ids });
                else
                  await discover(
                    node.child_model,
                    child_ids,
                    node.children ?? {},
                    current_path,
                  );
              }
              delete_work.push({ model, ids: fresh_ids });
            };

            await discover(defined_plan.model, root_ids, defined_plan.plan, []);
            if (violations.length) throw new Error('DELETE_RESTRICTED');
            const files: StorageDeleteFile[] = [];
            const affected_rows: DeleteAffectedRows[] = [];
            for (const work of delete_work)
              files.push(
                ...(await collect_files(tx, work.model, work.ids, batch_size)),
              );

            for (const work of detach_work) {
              const model = work.node.child_model;
              const meta = getTableMeta(model);
              const ids = work.ids.filter(
                (value) => !visited.get(model)?.has(value),
              );
              if (!ids.length) continue;
              const delegate_name =
                model.charAt(0).toLowerCase() + model.slice(1);
              const data = {
                ...work.node.detach_data,
                ...(meta.fields_list.includes('modified_date_time')
                  ? { modified_date_time: new Date() }
                  : {}),
              };
              for (const batch of chunks(ids, batch_size))
                await tx[delegate_name].updateMany({
                  where: { [meta.primary_key]: { in: batch } },
                  data,
                });
              affected_rows.push({ model, action: 'detach', ids });
            }
            for (const work of delete_work) {
              const primary_key = getTableMeta(work.model).primary_key;
              for (const batch of chunks(work.ids, batch_size))
                await tx.$executeRawUnsafe(
                  `DELETE FROM ${q(work.model)} WHERE ${q(primary_key)} = ANY($1::uuid[])`,
                  batch,
                );
              affected_rows.push({
                model: work.model,
                action: 'delete',
                ids: work.ids,
              });
            }
            return { files, affected_rows };
          },
          {
            isolationLevel: 'Serializable',
            timeout: transaction_timeout_ms,
            maxWait: 10000,
          },
        );
        break;
      } catch (error: any) {
        if (violations.length) {
          const message = [
            `Cannot delete ${name} because related records exist:`,
            ...violations.map((value) => `${value.path}: ${value.count}`),
          ].join('\n');
          return failure(message, '', violations);
        }
        const retryable =
          error?.code === 'P2034' ||
          ['40001', '40P01'].includes(error?.meta?.code);
        if (!retryable || attempt === 2) throw error;
      }
    }
    if (!committed) return failure(`${name} not found.`);
    const unique_files = [
      ...new Map(
        committed.files.map((file) => [
          JSON.stringify([file.file_provider, file.file_key]),
          file,
        ]),
      ).values(),
    ];
    let storage_result: StorageDeleteResult | undefined;
    if (unique_files.length) {
      try {
        storage_result = await storage.delete_files(unique_files);
      } catch (error) {
        storage_result = {
          total: unique_files.length,
          succeeded: 0,
          failed: unique_files.length,
          errors: [error_message(error)],
          failed_files: unique_files,
        };
      }
    }
    return {
      status: true,
      message: storage_result?.failed
        ? `${name} deleted in database, but ${storage_result.failed} file(s) could not be deleted.`
        : `${name} deleted successfully.`,
      error: storage_result?.errors.join(' | ') ?? '',
      affected_rows: committed.affected_rows,
      restrict_violations: [],
      ...(storage_result ? { storage_result } : {}),
    };
  } catch (error) {
    return failure(`Failed to delete ${name}.`, error_message(error));
  }
};
