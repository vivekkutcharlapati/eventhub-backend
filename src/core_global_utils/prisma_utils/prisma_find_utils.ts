import { BadRequestException } from '@nestjs/common';
import { getRelationModel, getTableMeta } from 'src/core_table/table_config';
import type { ModelName } from 'src/core_table/table_config';

// Models
export type FindOrder = { field: string; direction: 'asc' | 'desc' };
export type TableEntries<T> = Record<string, T>[];
export type FindQueryDTO = {
  load_parents: 'Yes' | 'No' | 'Custom';
  load_parents_list: string[];
  load_child: 'Yes' | 'No' | 'Custom';
  load_child_list: string[];
  load_child_count: 'Yes' | 'No' | 'Custom';
  load_child_count_list: string[];
  order_by: TableEntries<FindOrder[]>;
  fields: TableEntries<string[]>;
  where: TableEntries<Record<string, any>>;
  table_aliases: { table: string; alias: string }[];
  paging?: 'Yes' | 'No';
  page_count?: number;
  page_index?: number;
  date_format_id?: string | null;
  time_zone_id?: string | null;
};
export type FindNode = {
  model: ModelName;
  key: string;
  relation?: string;
  parent: boolean;
  data: boolean;
  count: boolean;
  children: FindNode[];
};
export type FindQuery = {
  model: ModelName;
  dto: FindQueryDTO;
  root: FindNode;
  aliases: Record<string, string>;
  orders: Record<string, FindOrder[]>;
  fields: Record<string, string[]>;
  wheres: Record<string, Record<string, any>>;
  service_where: Record<string, any>;
};

// Filter Methods
export const buildIn = (field: string, values?: readonly any[]) =>
  values?.length ? { [field]: { in: [...values] } } : {};
export const buildInArray = (field: string, values?: readonly any[]) =>
  values?.length ? { [field]: { hasSome: [...values] } } : {};
export const buildInChild = (
  relation: string,
  field: string,
  values?: readonly any[],
) =>
  values?.length
    ? { [relation]: { some: { [field]: { in: [...values] } } } }
    : {};
export const addPrefix = (
  prefix: string,
  fields: readonly string[],
  type: 'parent' | 'child' = 'parent',
) =>
  fields.map((field) => `${prefix}.${type === 'child' ? 'some.' : ''}${field}`);
export const search = (
  fields: readonly string[],
  value?: string,
  modeInsensitive = true,
): Record<string, any> => {
  const term = typeof value === 'string' ? value.trim() : '';
  if (!term || !fields.length) return {};
  return {
    OR: fields.map((path) => {
      let filter: any = {
        contains: term,
        ...(modeInsensitive ? { mode: 'insensitive' } : {}),
      };
      for (const key of path.split('.').reverse()) filter = { [key]: filter };
      return filter;
    }),
  };
};

// Common Methods
const fail = (message: string): never => {
  throw new Error(message);
};
const plain = (value: any): boolean =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));
const safe_key = (key: string): void => {
  if (['__proto__', 'prototype', 'constructor'].includes(key))
    fail('Invalid query key: ' + key);
};
const unique_list = (value: unknown, label: string): string[] => {
  if (
    !Array.isArray(value) ||
    value.some(
      (item) =>
        typeof item !== 'string' || !item.trim() || item !== item.trim(),
    )
  )
    fail(label + ' must contain nonempty names.');
  const list = value as string[];
  if (list.length > 100 || new Set(list).size !== list.length)
    fail(label + ' contains duplicates or too many entries.');
  list.forEach(safe_key);
  return list;
};
const entries = <T>(value: unknown, label: string): Record<string, T> => {
  if (!Array.isArray(value) || value.length > 100)
    fail(label + ' must be an array of table entries.');
  const result = Object.create(null) as Record<string, T>;
  for (const entry of value as any[]) {
    if (!plain(entry) || Object.keys(entry).length !== 1)
      fail(label + ': each entry must have one table key.');
    const key = Object.keys(entry)[0];
    safe_key(key);
    if (
      !/^[A-Za-z][A-Za-z0-9_]*$/.test(key) ||
      Object.prototype.hasOwnProperty.call(result, key)
    )
      fail(label + ': invalid or duplicate table key ' + key);
    result[key] = entry[key];
  }
  return result;
};
const and = (
  ...values: (Record<string, any> | undefined)[]
): Record<string, any> => {
  const filters = values.filter(
    (value) => value && Object.keys(value).length,
  ) as Record<string, any>[];
  return filters.length ? { AND: filters } : {};
};
const target = (
  model: ModelName,
  name: string,
  aliases: Record<string, string>,
): { relation: string; model: ModelName; parent: boolean } => {
  const relation = aliases[name] ?? name;
  const meta = getTableMeta(model);
  const parent = meta.parents_list.includes(relation);
  if (!parent && !meta.child_list.includes(relation))
    fail('Unknown relation: ' + model + '.' + name);
  return { relation, model: getRelationModel(relation), parent };
};
const order_path = (model: ModelName, path: string): void => {
  const parts = path.split('.');
  if (!parts.length || parts.length > 8 || parts.some((part) => !part))
    fail('Invalid order field: ' + path);
  let current = model;
  for (const relation of parts.slice(0, -1)) {
    if (!getTableMeta(current).parents_list.includes(relation))
      fail('Ordering paths must use parent relations: ' + path);
    current = getRelationModel(relation);
  }
  if (!getTableMeta(current).fields_list.includes(parts[parts.length - 1]))
    fail('Unknown order field: ' + path);
};
const scalar_filter = (value: any, depth = 0): void => {
  if (depth > 12) fail('Filter nesting is too deep.');
  if (value === null || ['string', 'boolean'].includes(typeof value)) return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (Array.isArray(value)) {
    if (value.length > 1000) fail('Filter array is too large.');
    value.forEach((item) => scalar_filter(item, depth + 1));
    return;
  }
  if (!plain(value)) fail('Invalid filter value.');
  const allowed = [
    'equals',
    'in',
    'notIn',
    'lt',
    'lte',
    'gt',
    'gte',
    'contains',
    'startsWith',
    'endsWith',
    'mode',
    'not',
    'has',
    'hasSome',
    'hasEvery',
    'isEmpty',
    'path',
    'string_contains',
    'string_starts_with',
    'string_ends_with',
    'array_contains',
    'array_starts_with',
    'array_ends_with',
  ];
  for (const [key, item] of Object.entries(value)) {
    safe_key(key);
    if (!allowed.includes(key)) fail('Unknown scalar filter operator: ' + key);
    if (key === 'mode' && !['default', 'insensitive'].includes(item as string))
      fail('Invalid search mode.');
    if (
      ['in', 'notIn', 'hasSome', 'hasEvery', 'path'].includes(key) &&
      !Array.isArray(item)
    )
      fail(key + ' must be an array.');
    if (key === 'isEmpty' && typeof item !== 'boolean')
      fail('isEmpty must be boolean.');
    if (
      [
        'equals',
        'array_contains',
        'array_starts_with',
        'array_ends_with',
      ].includes(key)
    ) {
      json_value(item, depth + 1);
    } else scalar_filter(item, depth + 1);
  }
};
const json_value = (value: any, depth = 0): void => {
  if (depth > 12) fail('JSON filter nesting is too deep.');
  if (plain(value)) {
    for (const [key, item] of Object.entries(value)) {
      safe_key(key);
      json_value(item, depth + 1);
    }
  } else if (Array.isArray(value)) {
    if (value.length > 1000) fail('JSON filter array is too large.');
    value.forEach((item) => json_value(item, depth + 1));
  } else if (
    value !== null &&
    !['string', 'boolean'].includes(typeof value) &&
    !(typeof value === 'number' && Number.isFinite(value))
  )
    fail('Invalid JSON filter value.');
};
const where_fields = (model: ModelName, value: any, depth = 0): void => {
  if (depth > 8 || !plain(value))
    fail('Invalid or excessively nested where condition for ' + model);
  const meta = getTableMeta(model);
  for (const [key, condition] of Object.entries(value)) {
    safe_key(key);
    if (['AND', 'OR', 'NOT'].includes(key)) {
      const list = Array.isArray(condition) ? condition : [condition];
      if (list.length > 100) fail('Too many logical conditions.');
      list.forEach((item) => where_fields(model, item, depth + 1));
    } else if (meta.fields_list.includes(key)) {
      scalar_filter(condition);
      if (
        meta.date_fields.includes(key) ||
        meta.date_time_fields.includes(key) ||
        meta.time_fields.includes(key)
      ) {
        const check = (item: any): void => {
          if (item === null) return;
          if (
            typeof item !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(item) ||
            Number.isNaN(Date.parse(item))
          )
            fail('Invalid date filter: ' + model + '.' + key);
        };
        if (plain(condition))
          for (const [operator, item] of Object.entries(condition as object)) {
            if (['equals', 'lt', 'lte', 'gt', 'gte'].includes(operator))
              check(item);
            if (['in', 'notIn'].includes(operator))
              (item as any[]).forEach(check);
          }
        else check(condition);
      }
    } else if (
      meta.parents_list.includes(key) ||
      meta.child_list.includes(key)
    ) {
      const child_model = getRelationModel(key);
      if (condition === null) {
        if (!meta.parents_list.includes(key))
          fail('List relation cannot equal null: ' + key);
        continue;
      }
      if (!plain(condition)) fail('Invalid relation condition: ' + key);
      const operators = Object.keys(condition as object);
      if (
        operators.some((operator) =>
          ['some', 'every', 'none', 'is', 'isNot'].includes(operator),
        )
      ) {
        for (const operator of operators) {
          if (
            !(
              meta.parents_list.includes(key)
                ? ['is', 'isNot']
                : ['some', 'every', 'none']
            ).includes(operator)
          )
            fail('Invalid relation operator: ' + key + '.' + operator);
          const nested = (condition as any)[operator];
          if (nested !== null) where_fields(child_model, nested, depth + 1);
          else if (!['is', 'isNot'].includes(operator))
            fail('List relation filter cannot be null.');
        }
      } else {
        if (!meta.parents_list.includes(key))
          fail('Child relation filter requires some, every or none: ' + key);
        where_fields(child_model, condition, depth + 1);
      }
    } else fail('Unknown where field: ' + model + '.' + key);
  }
};

// Query Validation
export const validate_find_query = ({
  model,
  dto,
}: {
  model: ModelName;
  dto: unknown;
}): void => {
  query_input(model, dto);
};
const make_query = (model: ModelName, dto: FindQueryDTO): FindQuery => {
  getTableMeta(model);
  const aliases: Record<string, string> = Object.create(null);
  if (!Array.isArray(dto.table_aliases) || dto.table_aliases.length > 100)
    fail('Invalid table_aliases.');
  for (const item of dto.table_aliases) {
    if (
      !plain(item) ||
      Object.keys(item).some((key) => !['table', 'alias'].includes(key)) ||
      typeof item.table !== 'string' ||
      typeof item.alias !== 'string' ||
      !/^C_[A-Z][A-Za-z0-9]*(?:_[A-Za-z][A-Za-z0-9_]*)?$/.test(item.alias) ||
      item.alias === item.table ||
      aliases[item.alias]
    )
      fail('Invalid or duplicate table alias.');
    getRelationModel(item.table);
    if (!item.table.startsWith('C_'))
      fail('Aliases currently target child list relations only.');
    aliases[item.alias] = item.table;
  }
  for (const name of Object.keys(aliases))
    if (aliases[aliases[name]]) fail('An alias cannot target another alias.');
  const root: FindNode = {
    model,
    key: model,
    parent: false,
    data: true,
    count: false,
    children: [],
  };
  const seen = new Map<string, ModelName>([[model, model]]);
  const add = (path: string, kind: 'parent' | 'child' | 'count') => {
    const parts = path.split('.');
    if (parts.length > 8 || parts.some((part) => !part))
      fail('Invalid relation path: ' + path);
    let node = root;
    parts.forEach((key, index) => {
      const next = target(node.model, key, aliases);
      if (!index && kind === 'parent' && !next.parent)
        fail('Parent list must start with a parent: ' + path);
      if (!index && kind === 'child' && next.parent)
        fail('Child list must start with a child: ' + path);
      const last = index === parts.length - 1;
      if (last && kind === 'count' && next.parent)
        fail('Count must end with a child list: ' + path);
      if (
        aliases[key] &&
        (getTableMeta(node.model).parents_list.includes(key) ||
          getTableMeta(node.model).child_list.includes(key))
      )
        fail('Alias shadows a real relation: ' + key);
      let child = node.children.find((item) => item.key === key);
      if (!child) {
        child = { ...next, key, data: false, count: false, children: [] };
        node.children.push(child);
      }
      if (!last || kind !== 'count') child.data = true;
      if (last && kind === 'count') child.count = true;
      seen.set(key, next.model);
      seen.set(next.relation, next.model);
      node = child;
    });
  };
  for (const [flag, list, kind] of [
    ['load_parents', 'load_parents_list', 'parent'],
    ['load_child', 'load_child_list', 'child'],
    ['load_child_count', 'load_child_count_list', 'count'],
  ] as const) {
    if (!['Yes', 'No', 'Custom'].includes(dto[flag])) fail('Invalid ' + flag);
    const paths = unique_list(dto[list], list);
    // Validate custom paths even when their loading mode is No or Yes.
    if (dto[flag] === 'Custom') paths.forEach((path) => add(path, kind));
    else {
      for (const path of paths) {
        let current = model;
        const parts = path.split('.');
        if (parts.length > 8 || parts.some((part) => !part))
          fail('Invalid relation path: ' + path);
        parts.forEach((key, index) => {
          const next = target(current, key, aliases);
          if (
            (!index && kind === 'parent' && !next.parent) ||
            (!index && kind === 'child' && next.parent) ||
            (index === parts.length - 1 && kind === 'count' && next.parent)
          )
            fail('Invalid relation list path: ' + path);
          current = next.model;
        });
      }
      if (dto[flag] === 'Yes') {
        const meta = getTableMeta(model);
        (kind === 'parent' ? meta.parents_list : meta.child_list).forEach(
          (path) => add(path, kind),
        );
      }
    }
  }
  for (const alias of Object.keys(aliases))
    if (!seen.has(alias))
      fail('Alias is not used in the loaded graph: ' + alias);
  const orders = entries<FindOrder[]>(dto.order_by, 'order_by');
  const fields = entries<string[]>(dto.fields, 'fields');
  const wheres = entries<Record<string, any>>(dto.where, 'where');
  for (const map of [orders, fields, wheres])
    for (const key of Object.keys(map))
      if (!seen.has(key))
        fail('Table is not present in requested graph: ' + key);
  for (const [key, list] of Object.entries(fields)) {
    unique_list(list, 'fields.' + key);
    if (!list.length) fail('Explicit fields list cannot be empty: ' + key);
    const meta = getTableMeta(seen.get(key)!);
    list.forEach((field) => {
      if (
        !meta.fields_list.includes(field) ||
        meta.find_ignore_fields.includes(field)
      )
        fail('Unknown or ignored field: ' + key + '.' + field);
    });
  }
  for (const [key, list] of Object.entries(orders)) {
    if (!Array.isArray(list) || list.length > 100)
      fail('Invalid order_by.' + key);
    const used = new Set<string>();
    for (const item of list) {
      if (
        !plain(item) ||
        Object.keys(item).some(
          (property) => !['field', 'direction'].includes(property),
        ) ||
        typeof item.field !== 'string' ||
        !['asc', 'desc'].includes(item.direction) ||
        used.has(item.field)
      )
        fail('Invalid or duplicate order field: ' + key);
      order_path(seen.get(key)!, item.field);
      used.add(item.field);
    }
  }
  for (const [key, where] of Object.entries(wheres))
    where_fields(seen.get(key)!, where);
  return {
    model,
    dto,
    root,
    aliases,
    orders,
    fields,
    wheres,
    service_where: {},
  };
};

const query_input = (model: ModelName, dto: unknown): FindQuery => {
  try {
    if (!plain(dto)) fail('Query must be an object.');
    return make_query(model, dto as FindQueryDTO);
  } catch (error) {
    throw new BadRequestException(
      error instanceof Error ? error.message : 'Invalid find query.',
    );
  }
};

// Query Building
export const build_find_query = ({
  model,
  dto,
  service_where = {},
}: {
  model: ModelName;
  dto: unknown;
  service_where?: Record<string, any>;
}): FindQuery => {
  const query = query_input(model, dto);
  query.service_where = service_where;
  return query;
};
const node_fields = (query: FindQuery, node: FindNode): string[] => {
  const meta = getTableMeta(node.model);
  return (
    query.fields[node.key] ??
    query.fields[node.relation ?? ''] ??
    meta.fields_list.filter((field) => !meta.find_ignore_fields.includes(field))
  );
};
const node_where = (query: FindQuery, node: FindNode) =>
  and(query.wheres[node.relation ?? ''], query.wheres[node.key]);
export const buildOrderBy = (
  items: readonly FindOrder[],
): Record<string, any>[] =>
  items.map((item) => {
    let result: any = item.direction;
    for (const part of item.field.split('.').reverse())
      result = { [part]: result };
    return result;
  });
const node_order = (query: FindQuery, node: FindNode) => {
  const own = query.orders[node.key];
  const source = query.orders[node.relation ?? ''];
  const meta = getTableMeta(node.model);
  const orders: FindOrder[] = [
    ...(own?.length
      ? own
      : source?.length
        ? source
        : [...meta.order_by].sort((a, b) => a.priority - b.priority)),
  ];
  if (!orders.some((item) => item.field === meta.primary_key))
    orders.push({ field: meta.primary_key, direction: 'asc' });
  return buildOrderBy(orders);
};
const scalar_select = (query: FindQuery, node: FindNode) =>
  Object.fromEntries(
    [
      ...new Set([
        ...node_fields(query, node),
        getTableMeta(node.model).primary_key,
      ]),
    ].map((field) => [field, true]),
  );
const delegate = (prisma: any, model: ModelName): any =>
  prisma[model.charAt(0).toLowerCase() + model.slice(1)];

// Query Execution
export const execute_find_query = async ({
  prisma,
  query,
}: {
  prisma: any;
  query: FindQuery;
}) => {
  const { dto, root } = query;
  const page_index = dto.page_index ?? 0;
  const page_count = dto.page_count ?? 100;
  if (
    !Number.isSafeInteger(page_index) ||
    page_index < 0 ||
    !Number.isSafeInteger(page_count) ||
    page_count < 1 ||
    page_count > 10000 ||
    (dto.paging && !['Yes', 'No'].includes(dto.paging))
  )
    fail('Invalid pagination.');
  const skip = dto.paging === 'No' ? 0 : page_index * page_count;
  if (!Number.isSafeInteger(skip)) fail('Pagination offset is too large.');
  const where = and(query.service_where, query.wheres[query.model]);
  const table = delegate(prisma, query.model);
  const total_count: number = await table.count({ where });
  const take = dto.paging === 'No' ? total_count : page_count;
  const data: any[] = total_count
    ? await table.findMany({
        where,
        select: scalar_select(query, root),
        orderBy: node_order(query, root),
        ...(dto.paging === 'No' ? {} : { take, skip }),
      })
    : [];
  const hydrate = async (node: FindNode, rows: any[]): Promise<void> => {
    if (!rows.length) return;
    const pk = getTableMeta(node.model).primary_key;
    const ids = [...new Set(rows.map((row) => row[pk]))];
    for (const child of node.children) {
      const filter = node_where(query, child);
      const has_where = Object.keys(filter).length > 0;
      const select: any = { [pk]: true };
      if (child.data)
        select[child.relation!] = {
          select: scalar_select(query, child),
          ...(!child.parent && has_where ? { where: filter } : {}),
          ...(!child.parent ? { orderBy: node_order(query, child) } : {}),
        };
      if (child.count)
        select._count = {
          select: { [child.relation!]: has_where ? { where: filter } : true },
        };
      const loaded: any[] = [];
      for (let offset = 0; offset < ids.length; offset += 500)
        loaded.push(
          ...(await delegate(prisma, node.model).findMany({
            where: { [pk]: { in: ids.slice(offset, offset + 500) } },
            select,
          })),
        );
      const by_id = new Map(loaded.map((row) => [row[pk], row]));
      let allowed: Set<any> | undefined;
      if (child.parent && has_where) {
        const child_pk = getTableMeta(child.model).primary_key;
        const parent_ids = [
          ...new Set(
            loaded
              .map((row) => row[child.relation!]?.[child_pk])
              .filter((value) => value != null),
          ),
        ];
        allowed = new Set();
        for (let offset = 0; offset < parent_ids.length; offset += 500) {
          const parents = await delegate(prisma, child.model).findMany({
            where: and(
              { [child_pk]: { in: parent_ids.slice(offset, offset + 500) } },
              filter,
            ),
            select: { [child_pk]: true },
          });
          parents.forEach((row: any) => allowed!.add(row[child_pk]));
        }
      }
      const nested: any[] = [];
      for (const row of rows) {
        const value = by_id.get(row[pk]);
        if (child.data) {
          // Clone each occurrence: repeated aliases must not mutate each other.
          const source = value?.[child.relation!];
          const clone = (item: any) => (item == null ? null : { ...item });
          row[child.key] = child.parent
            ? source &&
              (!allowed ||
                allowed.has(source[getTableMeta(child.model).primary_key]))
              ? clone(source)
              : null
            : Array.isArray(source)
              ? source.map(clone)
              : [];
          nested.push(
            ...(child.parent
              ? row[child.key]
                ? [row[child.key]]
                : []
              : row[child.key]),
          );
        }
        if (child.count) {
          row._count ??= {};
          row._count[child.key] = value?._count?.[child.relation!] ?? 0;
        }
      }
      if (child.data) await hydrate(child, nested);
    }
  };
  await hydrate(root, data);
  return { data, total_count, take, skip, page_index };
};

// Query Result Processing
export const process_query_result = ({
  data,
  query,
  formats,
  timeZone,
  formatDT,
}: {
  data: any[];
  query: FindQuery;
  formats: {
    DB_D: string;
    DB_DT: string;
    FR_D: string;
    FR_DT: string;
    DB_T?: string;
    FR_T?: string;
  };
  timeZone: string;
  formatDT: (value: any, format: string, timeZone: string) => any;
}): any[] => {
  const process = (row: any, node: FindNode): any => {
    if (row == null) return null;
    const meta = getTableMeta(node.model);
    const result: Record<string, any> = {};
    for (const field of node_fields(query, node)) {
      if (
        meta.find_ignore_fields.includes(field) ||
        !Object.prototype.hasOwnProperty.call(row, field)
      )
        continue;
      const value = row[field];
      const date = meta.date_fields.includes(field);
      const datetime = meta.date_time_fields.includes(field);
      const time = meta.time_fields.includes(field);
      if ((date || datetime || time) && value != null && value !== '') {
        // Calendar dates and wall-clock times are not timezone-shifted.
        const zone = datetime ? timeZone : 'UTC';
        result[field] = formatDT(
          value,
          datetime
            ? formats.DB_DT
            : date
              ? formats.DB_D
              : (formats.DB_T ?? 'HH:mm:ss'),
          zone,
        );
        result[field + '_f'] = formatDT(
          value,
          datetime
            ? formats.FR_DT
            : date
              ? formats.FR_D
              : (formats.FR_T ?? 'HH:mm:ss'),
          zone,
        );
      } else result[field] = value;
    }
    for (const child of node.children)
      if (child.data) {
        result[child.key] = child.parent
          ? process(row[child.key], child)
          : (row[child.key] ?? []).map((item: any) => process(item, child));
      }
    if (row._count) result._count = { ...row._count };
    return result;
  };
  return data.map((row) => process(row, query.root));
};

// Range Methods
export const build_range = (
  field: string,
  from: number | string | null,
  to: number | string | null,
) => {
  if (from == null && to == null) return {};
  const comparable = (value: number | string) =>
    typeof value === 'string' && value.includes('T')
      ? Date.parse(value)
      : value;
  if (from != null && to != null && comparable(from) > comparable(to))
    throw new BadRequestException(field + ': from must not exceed to.');
  return {
    [field]: {
      ...(from != null ? { gte: from } : {}),
      ...(to != null ? { lte: to } : {}),
    },
  };
};
