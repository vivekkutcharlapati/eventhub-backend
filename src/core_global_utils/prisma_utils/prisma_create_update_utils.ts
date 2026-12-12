import { createHash } from 'node:crypto';
import { getTableMeta } from 'src/core_table/table_config';
import type { ModelName } from 'src/core_table/table_config';

// Models
export type UniqueRule = {
  fields: readonly string[];
  message: string;
};
export type UniqueResult = {
  status: boolean;
  message: string;
  fields: readonly string[];
};
export type AutoFieldRule = {
  field: string;
} & (
  | { type: 'sequence'; scope: readonly string[]; start: 1 }
  | {
      type: 'format';
      source: string;
      prefix: string;
      pad: number;
      when: 'empty';
      on_update: 'manual_only';
    }
);
export type FieldHistoryRule = {
  field: string;
  history_model: ModelName;
  child_key: string;
  old_field: string;
  new_field: string;
  changed_date_time_field?: string;
};

export type FieldHistoryResult = {
  status: boolean;
  message: string;
  error: string;
  inserted_count: number;
  failed_records: { history_model: ModelName; error: string }[];
};

// Common Methods
const delegate = (prisma: any, model: ModelName): any =>
  prisma[model.charAt(0).toLowerCase() + model.slice(1)];
const q = (value: string): string => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value))
    throw new Error('Invalid SQL identifier.');
  return `"${value}"`;
};
const valid_id = (id: string): void => {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    throw new Error('Invalid UUID format.');
  }
};
const fields_exist = (model: ModelName, fields: readonly string[]): void => {
  const meta = getTableMeta(model);
  if (new Set(fields).size !== fields.length)
    throw new Error('Duplicate field names.');
  for (const field of fields)
    if (!meta.fields_list.includes(field)) {
      throw new Error('Unknown scalar field: ' + model + '.' + field);
    }
};
const require_transaction = (prisma: any): void => {
  if (typeof prisma.$transaction === 'function') {
    throw new Error('Pass the transaction client from prisma.$transaction().');
  }
};
const canonical = (value: any): string => {
  if (value instanceof Date) return 'date:' + value.toISOString();
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + canonical(value[key]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value) ?? 'undefined';
};

// Find Method
export const find_one_by_id = async <M extends ModelName>({
  prisma,
  model,
  id,
  fields,
  lock = false,
}: {
  prisma: any;
  model: M;
  id: string;
  fields?: readonly string[];
  lock?: boolean;
}): Promise<Record<string, any> | null> => {
  const meta = getTableMeta(model);
  if (typeof id !== 'string' || !id) return null;
  try {
    valid_id(id);
    if (fields !== undefined) {
      if (!Array.isArray(fields) || !fields.length) return null;
      fields_exist(model, fields);
    }
  } catch {
    return null;
  }
  if (lock) {
    require_transaction(prisma);
    const columns = fields ? fields.map(q).join(', ') : '*';
    const rows = await prisma.$queryRawUnsafe(
      `SELECT ${columns} FROM ${q(model)} WHERE ${q(meta.primary_key)} = $1::uuid FOR UPDATE`,
      id,
    );
    return rows[0] ?? null;
  }
  return delegate(prisma, model).findUnique({
    where: { [meta.primary_key]: id },
    ...(fields
      ? { select: Object.fromEntries(fields.map((field) => [field, true])) }
      : {}),
  });
};

// Unique Method
export const check_unique = async <M extends ModelName>({
  prisma,
  model,
  data,
  rules,
  id = '',
}: {
  prisma: any;
  model: M;
  data: Record<string, any>;
  rules: readonly UniqueRule[];
  id?: string;
}): Promise<UniqueResult> => {
  const meta = getTableMeta(model);
  if (id) valid_id(id);
  for (const rule of rules) {
    if (!rule.fields.length) throw new Error('Unique rule requires fields.');
    fields_exist(model, rule.fields);
    for (const field of rule.fields)
      if (
        !Object.prototype.hasOwnProperty.call(data, field) ||
        data[field] === undefined
      ) {
        throw new Error('Missing final unique value: ' + field);
      }
    // Ordinary PostgreSQL unique constraints allow repeated null values.
    if (rule.fields.some((field) => data[field] === null)) continue;
    const duplicate = await delegate(prisma, model).findFirst({
      where: {
        ...Object.fromEntries(rule.fields.map((field) => [field, data[field]])),
        ...(id ? { NOT: { [meta.primary_key]: id } } : {}),
      },
      select: { [meta.primary_key]: true },
    });
    if (duplicate)
      return { status: false, message: rule.message, fields: rule.fields };
  }
  return { status: true, message: '', fields: [] };
};

// Auto Field Method
export const generate_auto_fields = async <M extends ModelName>({
  prisma,
  model,
  data,
  rules,
  old_data,
}: {
  prisma: any;
  model: M;
  data: Record<string, any>;
  rules: readonly AutoFieldRule[];
  old_data?: Record<string, any>;
}): Promise<Record<string, string | number>> => {
  require_transaction(prisma);
  fields_exist(
    model,
    rules.map((rule) => rule.field),
  );
  const result: Record<string, string | number> = {};
  const sequences = rules.filter(
    (rule) => rule.type === 'sequence',
  ) as (AutoFieldRule & { type: 'sequence' })[];
  const formats = rules.filter(
    (rule) => rule.type === 'format',
  ) as (AutoFieldRule & { type: 'format' })[];
  for (const rule of sequences) {
    fields_exist(model, rule.scope);
    if (rule.start !== 1 || rule.scope.includes(rule.field))
      throw new Error('Invalid sequence rule.');
    for (const field of rule.scope) {
      if (
        data[field] == null ||
        !['string', 'number', 'boolean'].includes(typeof data[field]) ||
        (typeof data[field] === 'number' && !Number.isFinite(data[field]))
      )
        throw new Error('Missing or invalid sequence scope: ' + field);
    }
  }
  for (const rule of formats) {
    fields_exist(model, [rule.source]);
    if (
      !sequences.some((sequence) => sequence.field === rule.source) ||
      rule.when !== 'empty' ||
      rule.on_update !== 'manual_only' ||
      typeof rule.prefix !== 'string' ||
      !Number.isSafeInteger(rule.pad) ||
      rule.pad < 1 ||
      rule.pad > 1000
    ) {
      throw new Error('Invalid format rule.');
    }
  }
  // Deterministic lock order avoids deadlocks between multiple sequences.
  for (const rule of [...sequences].sort((a, b) =>
    a.field.localeCompare(b.field),
  )) {
    if (old_data) {
      if (
        rule.scope.some(
          (field) => canonical(data[field]) !== canonical(old_data[field]),
        )
      ) {
        throw new Error(
          'Changing sequence scope requires an explicit reassignment policy.',
        );
      }
      const old = old_data[rule.field];
      if (!Number.isSafeInteger(old) || old < 1)
        throw new Error('Invalid existing sequence value.');
      result[rule.field] = old;
      continue;
    }
    const scope = Object.fromEntries(
      [...rule.scope].sort().map((field) => [field, data[field]]),
    );
    const digest = createHash('sha256')
      .update(canonical({ model, field: rule.field, scope }))
      .digest();
    const lock_key = digest.readBigInt64BE(0).toString();
    await prisma.$executeRawUnsafe(
      'SELECT pg_advisory_xact_lock($1::bigint)',
      lock_key,
    );
    const aggregate = await delegate(prisma, model).aggregate({
      where: scope,
      _max: { [rule.field]: true },
    });
    const next = Math.max(aggregate._max[rule.field] ?? 0, 0) + 1;
    if (!Number.isSafeInteger(next) || next > 2147483647)
      throw new Error('Sequence exceeds Prisma Int capacity.');
    result[rule.field] = next;
  }
  for (const rule of formats) {
    const supplied = data[rule.field];
    if (supplied != null && typeof supplied !== 'string')
      throw new Error('Formatted code must be a string.');
    const text = typeof supplied === 'string' ? supplied : '';
    if (old_data) {
      result[rule.field] = text.trim() ? text : old_data[rule.field];
      if (typeof result[rule.field] !== 'string')
        throw new Error('Invalid existing formatted code.');
    } else
      result[rule.field] = text.trim()
        ? text
        : rule.prefix + String(result[rule.source]).padStart(rule.pad, '0');
  }
  return result;
};

// History Method
export const create_field_history = async <M extends ModelName>({
  prisma,
  model,
  old_data,
  new_data,
  rules,
  extra_data = {},
}: {
  prisma: any;
  model: M;
  old_data?: Record<string, any>;
  new_data: Record<string, any>;
  rules: readonly FieldHistoryRule[];
  extra_data?: Partial<Record<ModelName, Record<string, any>>>;
}): Promise<FieldHistoryResult> => {
  const result: FieldHistoryResult = {
    status: true,
    message: '',
    error: '',
    inserted_count: 0,
    failed_records: [],
  };
  try {
    const meta = getTableMeta(model);
    if (!old_data) {
      result.message = 'No history insertion required for creation.';
      return result;
    }
    const id = new_data[meta.primary_key];
    valid_id(id);
    if (old_data[meta.primary_key] !== id)
      throw new Error(
        'History old/new records must have the same primary key.',
      );
    const work: { model: ModelName; data: Record<string, any> }[] = [];
    const used = new Set<string>();
    const timestamp = new Date();
    for (const rule of rules) {
      fields_exist(model, [rule.field]);
      const child = getTableMeta(rule.history_model);
      if (
        !meta.child_list.some(
          (relation) => relation.split('_')[1] === rule.history_model,
        )
      )
        throw new Error('History table is not a child of ' + model);
      if (
        new Set(
          [
            rule.child_key,
            rule.old_field,
            rule.new_field,
            rule.changed_date_time_field,
          ].filter(Boolean),
        ).size !==
        3 + (rule.changed_date_time_field ? 1 : 0)
      )
        throw new Error('History mapping fields must differ.');
      fields_exist(rule.history_model, [
        rule.child_key,
        rule.old_field,
        rule.new_field,
        ...(rule.changed_date_time_field ? [rule.changed_date_time_field] : []),
      ]);
      const identity = rule.history_model + ':' + rule.field;
      if (used.has(identity)) throw new Error('Duplicate history rule.');
      used.add(identity);
      if (
        !(rule.field in old_data) ||
        !(rule.field in new_data) ||
        old_data[rule.field] === undefined ||
        new_data[rule.field] === undefined
      )
        throw new Error(
          'History requires persisted old/new values: ' + rule.field,
        );
      if (canonical(old_data[rule.field]) === canonical(new_data[rule.field]))
        continue;
      const extra = extra_data[rule.history_model] ?? {};
      fields_exist(rule.history_model, Object.keys(extra));
      if (Object.prototype.hasOwnProperty.call(extra, child.primary_key))
        throw new Error('History primary keys must use database defaults.');
      work.push({
        model: rule.history_model,
        data: {
          ...extra,
          [rule.child_key]: id,
          [rule.old_field]: old_data[rule.field],
          [rule.new_field]: new_data[rule.field],
          ...(rule.changed_date_time_field
            ? { [rule.changed_date_time_field]: timestamp }
            : {}),
        },
      });
    }
    for (const item of work) {
      try {
        await delegate(prisma, item.model).create({ data: item.data });
        result.inserted_count++;
      } catch (error) {
        result.failed_records.push({
          history_model: item.model,
          error:
            error instanceof Error
              ? error.message
              : 'History insertion failed.',
        });
      }
    }
    result.status = result.failed_records.length === 0;
    result.message = result.status
      ? 'Field history processed successfully.'
      : 'Field history insertion partially failed.';
    result.error = result.failed_records
      .map((item) => item.history_model + ': ' + item.error)
      .join(' | ');
    return result;
  } catch (error) {
    return {
      ...result,
      status: false,
      message: 'Field history processing failed.',
      error:
        error instanceof Error ? error.message : 'History processing failed.',
    };
  }
};

// Join Details Methods
export const join_details_data = (
  model: ModelName,
  data: Record<string, any>,
) =>
  Object.fromEntries(
    Object.entries(getTableMeta(model).join_details).map(([field, sources]) => [
      field,
      sources
        .map((source) =>
          data[source] == null || String(data[source]).trim() === ''
            ? '-'
            : String(data[source]).trim(),
        )
        .join(', '),
    ]),
  );
