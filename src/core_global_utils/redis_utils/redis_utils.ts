import Redis from 'ioredis';
import { Logger } from '@nestjs/common';
import { BaseQuerySchema } from 'src/core_global_utils/zod_utils/zod_base_schema';
import { LoadChild, LoadChildCount, PAGING } from 'src/core_document/EnumsBase';
import { getRelationModel, ModelName } from 'src/core_table/table_config';
import {
  build_find_query,
  buildIn,
  execute_find_query,
} from 'src/core_global_utils/prisma_utils/prisma_find_utils';
import { format_find_rows } from 'src/core_global_utils/date_utils/date_utils';
import { DateFormatCustomService } from 'src/core/core_date_time/date_format/date_format_custom.service';
import { TimeZoneCustomService } from 'src/core/core_date_time/time_zone/time_zone_custom.service';
import {
  FBR,
  simpleFBR,
} from 'src/core_global_utils/response_utils/response_utils';
import { PRISMA_CACHE_CONFIG as GENERATED_PRISMA_CACHE_CONFIG } from 'src/core_table/table_cache_config';

// Models
export type CacheType =
  | 'cache_simple'
  | 'cache'
  | 'cache_child_count'
  | 'cache_child_data'
  | 'cache_multiple'
  | 'cache_child_count_multiple'
  | 'cache_child_data_multiple';
type CacheConfig = {
  scope: string[];
  apis: string[];
  simple: string[];
  count: string[];
  data: string[];
  parents: string[];
  childs: string[];
};
const CACHE_CONFIG: Partial<Record<ModelName, CacheConfig>> =
  GENERATED_PRISMA_CACHE_CONFIG;
const logger = new Logger('RedisCache');
const prefix = (model: ModelName) => 'cache:' + model + ':';
const snake = (name: string) =>
  name
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase();
const model_version = (model: ModelName) => 'cache_version:' + model;
const scope_version = (model: ModelName, id: string) =>
  model_version(model) + ':' + id;
const dependents = new Map<ModelName, Set<ModelName>>();
for (const [owner, config] of Object.entries(CACHE_CONFIG)) {
  for (const path of [...config.count, ...config.data]) {
    for (const relation of path.split('.')) {
      const target = getRelationModel(relation);
      if (!dependents.has(target)) dependents.set(target, new Set());
      dependents.get(target)!.add(owner as ModelName);
    }
  }
}
const guarded_save = `
  for i = 2, #KEYS do
    if (redis.call('GET', KEYS[i]) or '0') ~= ARGV[i-1] then return 0 end
  end
  redis.call('SET', KEYS[1], ARGV[#KEYS], 'EX', 7200)
  return 1
`;

// Cache Methods
export const cache_find = async ({
  prisma,
  redis,
  model,
  type,
  dto,
  format,
  timezone,
}: {
  prisma: any;
  redis: Redis;
  model: ModelName;
  type: CacheType;
  dto: Record<string, any>;
  format: DateFormatCustomService;
  timezone: TimeZoneCustomService;
}): Promise<FBR> => {
  const config = CACHE_CONFIG[model];
  if (!config?.apis.includes(type))
    throw new Error('Cache API is not configured.');
  const multiple = type.endsWith('multiple');
  const scopes = config.scope.map((field) => ({
    field,
    ids: [
      ...new Set<string>(multiple ? dto[field + 's'] : [dto[field]]),
    ].sort(),
  }));
  for (const { ids } of scopes)
    if (
      !ids.length ||
      ids.some((id) => typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id))
    )
      throw new Error('Invalid cache scope.');
  const scope_key =
    scopes.map(({ field, ids }) => field + '=' + ids.join(',')).join(':') ||
    'all';
  const key =
    prefix(model) + 'get_' + snake(model) + '_' + type + ':' + scope_key;
  const versions = [
    model_version(model),
    ...[...new Set(scopes.flatMap(({ ids }) => ids))].map((id) =>
      scope_version(model, id),
    ),
  ];
  let stamps: string[] | null = null;
  let data: any[] | null = null;
  try {
    stamps = (await redis.mget(...versions)).map((value) => value ?? '0');
    const saved = await redis.get(key);
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) data = parsed;
    }
  } catch (error) {
    logger.warn('Cache read failed: ' + String(error));
  }
  const input = BaseQuerySchema.parse({
    paging: PAGING.No,
    date_format_id: dto.date_format_id ?? '',
    time_zone_id: dto.time_zone_id ?? '',
  });
  if (type === 'cache_simple') input.fields = [{ [model]: config.simple }];
  if (type.includes('child_count')) {
    input.load_child_count = LoadChildCount.Custom;
    input.load_child_count_list = [...config.count];
  }
  if (type.includes('child_data')) {
    input.load_child = LoadChild.Custom;
    input.load_child_list = [...config.data];
  }
  const service_where = Object.assign(
    {},
    ...scopes.map(({ field, ids }) => buildIn(field, ids)),
  );
  const query = build_find_query({ model, dto: input, service_where });
  if (data === null) {
    data = (await execute_find_query({ prisma, query })).data;
    if (stamps !== null)
      try {
        await redis.eval(
          guarded_save,
          versions.length + 1,
          key,
          ...versions,
          ...stamps,
          JSON.stringify(data),
        );
      } catch (error) {
        logger.warn('Cache save failed: ' + String(error));
      }
  }
  return simpleFBR(await format_find_rows(data, query, format, timezone));
};

// Reset Methods
export const reset_cache_model = async (
  redis: Redis,
  model: ModelName,
  ids: readonly string[] = [],
  parents = false,
  childs = false,
  visited = new Set<ModelName>(),
): Promise<void> => {
  if (visited.has(model)) return;
  visited.add(model);
  const config = CACHE_CONFIG[model];
  if (config) {
    const scopes = [...new Set(ids.filter(Boolean))];
    const all = !config.scope.length || !scopes.length;
    for (const version of all
      ? [model_version(model)]
      : scopes.map((id) => scope_version(model, id)))
      await redis.incr(version);
    for (const pattern of all
      ? [prefix(model) + '*']
      : scopes.map((id) => prefix(model) + '*' + id + '*')) {
      let cursor = '0';
      do {
        const [next, keys] = await redis.scan(
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          100,
        );
        cursor = next;
        if (keys.length) await redis.unlink(...keys);
      } while (cursor !== '0');
    }
  }
  const related = new Set<ModelName>(dependents.get(model) ?? []);
  if (config && parents)
    config.parents.forEach((relation) =>
      related.add(getRelationModel(relation)),
    );
  if (config && childs)
    config.childs.forEach((relation) =>
      related.add(getRelationModel(relation)),
    );
  for (const target of related)
    await reset_cache_model(redis, target, [], false, false, visited);
};
export const reset_cache_rows = async (
  redis: Redis,
  model: ModelName,
  rows: readonly (Record<string, any> | null)[],
) => {
  const fields = CACHE_CONFIG[model]?.scope ?? [];
  const ids = rows.flatMap((row) =>
    row
      ? fields
          .map((field) => row[field])
          .filter(
            (value): value is string => typeof value === 'string' && !!value,
          )
      : [],
  );
  await reset_cache_model(redis, model, ids, true, true);
};

// Redis Methods
export const clear_redis = async (redis: Redis, cache_key: string) => {
  await redis.del(cache_key);
};
export const clear_redis_all = async (
  redis: Redis,
  cache_key: string,
  id: string = '',
) => {
  if (id) {
    await redis.del(cache_key + id);
    return;
  }
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(
      cursor,
      'MATCH',
      cache_key + '*',
      'COUNT',
      100,
    );
    cursor = next;
    if (keys.length) await redis.del(...keys);
  } while (cursor !== '0');
};
export const redis_get_json = async <T = any>(
  redis: Redis,
  cache_key: string,
): Promise<T | null> => {
  const data = await redis.get(cache_key);
  if (data === null) return null;
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
};
export const redis_save_json = async (
  redis: Redis,
  cache_key: string,
  data: any,
) => {
  await redis.set(cache_key, JSON.stringify(data), 'EX', 7200);
};
export const redis_save_json_per = async (
  redis: Redis,
  cache_key: string,
  data: any,
) => {
  await redis.set(cache_key, JSON.stringify(data));
};
export const redis_save = async (
  redis: Redis,
  cache_key: string,
  data: any,
) => {
  await redis.set(cache_key, data, 'EX', 7200);
};
