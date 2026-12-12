import type { ModelName, UpdateJoinMeta } from 'src/core_table/table_config';
import { getRelationModel, getTableMeta } from 'src/core_table/table_config';

// Models
export type UpdateJoinFailedRelation = {
  relation_name: string;
  table_name: string;
  error: string;
};

export type UpdateJoinExecuteResult = {
  status: boolean;
  message: string;
  error?: string;
  total_relations: number;
  success_relations: string[];
  failed_relations: UpdateJoinFailedRelation[];
  total_updated_rows: number;
  total_parent_updated_rows: number;
};

export type ExecuteUpdateJoinNormaliseRawParams<M extends ModelName> = {
  prisma: any;
  model: M;
  id: string;
};

type JoinRelation = {
  relation_name: string;
  table_name: ModelName;
  child_key: string;
  reference_key: string;
  updates: { parent_field: string; child_field: string }[];
};

// Common Methods
const q = (identifier: string): string => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) {
    throw new Error('Invalid SQL identifier: ' + identifier);
  }
  return `"${identifier}"`;
};

const error_message = (error: unknown): string =>
  error instanceof Error ? error.message : 'Unknown join update error.';

const resolve_relation = (
  model: ModelName,
  mapping: UpdateJoinMeta,
): JoinRelation => {
  const parent = getTableMeta(model);
  if (!parent.child_list.includes(mapping.table_name)) {
    throw new Error('Unknown child relation: ' + mapping.table_name);
  }
  if (!mapping.table_name.startsWith('C_')) {
    throw new Error('Update joins must use C_ child relation names.');
  }
  if (
    mapping.suffix &&
    !/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(mapping.suffix)
  ) {
    throw new Error('Invalid field suffix: ' + mapping.suffix);
  }

  const table_name = getRelationModel(mapping.table_name);
  const child = getTableMeta(table_name);
  const suffix = mapping.suffix ? '_' + mapping.suffix : '';
  const child_key = parent.primary_key + suffix;
  if (!child.fields_list.includes(child_key)) {
    throw new Error(
      'Missing child foreign key: ' + table_name + '.' + child_key,
    );
  }

  const updates = parent.join_fields.map((parent_field) => {
    if (!parent.fields_list.includes(parent_field)) {
      throw new Error('Unknown parent join field: ' + parent_field);
    }
    const child_field = parent_field + suffix;
    if (
      !child.fields_list.includes(child_field) ||
      child_field === child.primary_key
    ) {
      throw new Error(
        'Invalid child join field: ' + table_name + '.' + child_field,
      );
    }
    return { parent_field, child_field };
  });

  return {

    relation_name: mapping.table_name,

    table_name,

    child_key,

    reference_key: parent.primary_key,

    updates,

  };
};

const execute_relation = async (
  prisma: any,
  model: ModelName,
  relation: JoinRelation,
  id: string | null,
): Promise<number> => {
  const child = getTableMeta(relation.table_name);
  const sets = relation.updates.map(
    (field) => `${q(field.child_field)} = parent.${q(field.parent_field)}`,
  );
  if (child.fields_list.includes('modified_date_time')) {
    sets.push(`${q('modified_date_time')} = CURRENT_TIMESTAMP`);
  }
  const differences = relation.updates.map(
    (field) =>
      `child.${q(field.child_field)} IS DISTINCT FROM parent.${q(field.parent_field)}`,
  );
  const sql = `
    UPDATE ${q(relation.table_name)} AS child
    SET ${sets.join(', ')}
    FROM ${q(model)} AS parent
    WHERE child.${q(relation.child_key)} = parent.${q(relation.reference_key)}
      ${id ? `AND parent.${q(relation.reference_key)} = $1::uuid` : ''}
      AND (${differences.join(' OR ')})
  `;

  return Number(
    id
      ? await prisma.$executeRawUnsafe(sql, id)
      : await prisma.$executeRawUnsafe(sql),
  );
};

// Parent Details Method
const build_details_expression = (model: ModelName): Record<string, string> => {
  const meta = getTableMeta(model);
  const expressions: Record<string, string> = Object.create(null);
  const visiting = new Set<string>();
  const build = (field: string): string => {
    if (expressions[field]) return expressions[field];
    if (visiting.has(field))
      throw new Error('Cyclic join_details dependency: ' + field);
    const sources = meta.join_details[field];
    if (
      !meta.fields_list.includes(field) ||
      !meta.join_fields.includes(field) ||
      field === meta.primary_key ||
      !Array.isArray(sources) ||
      !sources.length ||
      new Set(sources).size !== sources.length
    ) {
      throw new Error('Invalid join_details mapping: ' + model + '.' + field);
    }
    visiting.add(field);
    const parts = sources.map((source) => {
      if (!meta.fields_list.includes(source))
        throw new Error('Unknown join_details source: ' + source);
      const value = Object.prototype.hasOwnProperty.call(
        meta.join_details,
        source,
      )
        ? '(' + build(source) + ')'
        : 'source.' + q(source);
      return `COALESCE(NULLIF(BTRIM((${value})::text), ''), '-')`;
    });
    visiting.delete(field);
    expressions[field] = `CONCAT_WS(', ', ${parts.join(', ')})`;
    return expressions[field];
  };
  Object.keys(meta.join_details).forEach(build);
  return expressions;
};

const recalculate_details = async (
  prisma: any,
  model: ModelName,
  expressions: Record<string, string>,
  id: string | null,
): Promise<number> => {
  const fields = Object.keys(expressions);
  if (!fields.length) return 0;
  const meta = getTableMeta(model);
  const sets = fields.map((field) => `${q(field)} = calculated.${q(field)}`);
  if (meta.fields_list.includes('modified_date_time')) {
    sets.push(`${q('modified_date_time')} = CURRENT_TIMESTAMP`);
  }
  const sql = `
    WITH detail_values AS (
      SELECT source.${q(meta.primary_key)},
        ${fields.map((field) => expressions[field] + ' AS ' + q(field)).join(', ')}
      FROM ${q(model)} AS source
      ${id ? 'WHERE source.' + q(meta.primary_key) + ' = $1::uuid' : ''}
    )
    UPDATE ${q(model)} AS target
    SET ${sets.join(', ')}
    FROM detail_values AS calculated
    WHERE target.${q(meta.primary_key)} = calculated.${q(meta.primary_key)}
      AND (${fields.map((field) => `target.${q(field)} IS DISTINCT FROM calculated.${q(field)}`).join(' OR ')})
  `;
  return Number(
    id
      ? await prisma.$executeRawUnsafe(sql, id)
      : await prisma.$executeRawUnsafe(sql),
  );
};

// Update Join Method
export const executeUpdateJoinNormaliseRaw = async <M extends ModelName>({
  prisma,
  model,
  id,
}: ExecuteUpdateJoinNormaliseRawParams<M>): Promise<UpdateJoinExecuteResult> => {
  const result: UpdateJoinExecuteResult = {

    status: true,

    message: '',

    total_relations: 0,

    success_relations: [],

    failed_relations: [],

    total_updated_rows: 0,

    total_parent_updated_rows: 0,

  };

  try {
    const meta = getTableMeta(model);
    if (typeof id !== 'string')
      throw new Error('id must be a UUID or an empty string.');
    const parent_id = id === '' ? null : id.trim();
    if (
      parent_id !== null &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        parent_id,
      )
    ) {
      throw new Error('Invalid UUID format.');
    }
    const propagate = async (current_model: ModelName, current_id: string | null, path: string[] = [], ancestors: string[] = []): Promise<void> => {
      const token = current_model + ':' + (current_id ?? '*');
      if (ancestors.includes(token)) throw new Error('Cyclic join propagation: ' + path.join(' -> '));
      const current = getTableMeta(current_model);
      result.total_parent_updated_rows += await recalculate_details(prisma, current_model, build_details_expression(current_model), current_id);
      if (!current.join_fields.length) return;
      for (const mapping of current.update_joins) {
        const relation_path = [...path, mapping.table_name];
        const label = relation_path.join(' -> ');
        result.total_relations++;
        try {
          const relation = resolve_relation(current_model, mapping);
          result.total_updated_rows += await execute_relation(prisma, current_model, relation, current_id);
          result.success_relations.push(label);
          const child = getTableMeta(relation.table_name);
          const incoming = new Set(relation.updates.map((field) => field.child_field));
          const depends_on_incoming = (field: string, seen = new Set<string>()): boolean => {
            if (incoming.has(field)) return true;
            if (seen.has(field)) return false;
            seen.add(field);
            return (child.join_details[field] ?? []).some((source) => depends_on_incoming(source, seen));
          };
          if (!child.join_fields.some((field) => depends_on_incoming(field))) continue;
          if (current_id === null) {
            await propagate(relation.table_name, null, relation_path, [...ancestors, token]);
          } else {
            const delegate_name = relation.table_name.charAt(0).toLowerCase() + relation.table_name.slice(1);
            const rows = await prisma[delegate_name].findMany({ where: { [relation.child_key]: current_id }, select: { [child.primary_key]: true } });
            for (const row of rows) await propagate(relation.table_name, row[child.primary_key], relation_path, [...ancestors, token]);
          }
        } catch (error) {
          result.failed_relations.push({
            relation_name: label,
            table_name: getRelationModel(mapping.table_name),
            error: error_message(error)
          });
        }
      }
    };
    await propagate(model, parent_id);
    result.status = result.failed_relations.length === 0;
    const scope = parent_id ? ' for id ' + parent_id : '';
    result.message = `${model} join fields ${result.status ? 'updated successfully' : 'update partially failed'}${scope}. Parent rows recalculated: ${result.total_parent_updated_rows}. Relations: ${result.total_relations}. Child rows updated: ${result.total_updated_rows}.`;
    if (!Object.keys(meta.join_details).length && !meta.update_joins.length) {
      result.message = model + ' has no normalise join mappings configured.';
    }
    if (!result.status) {
      result.error = result.failed_relations
        .map((item) => item.relation_name + ': ' + item.error)
        .join(' | ');
    }
    return result;
  } catch (error) {
    return {

      ...result,

      status: false,

      message: 'Failed to update ' + model + ' join fields.',

      error: error_message(error),

    };
  }
};
