import { BadRequestException } from '@nestjs/common';
import type { ModelName } from 'src/core_table/table_config';
import { getTableMeta } from 'src/core_table/table_config';
// Link Tables
export const sync_child_links = async ({ prisma, model, parent_key, parent_id, target_key, targets, data }: {
  prisma: any;
  model: ModelName;
  parent_key: string;
  parent_id: string;
  target_key: string;
  targets?: readonly Record<string, any>[];
  data: (target: Record<string, any>) => Record<string, any>;
}): Promise<void> => {
  if (targets === undefined)
    return;
  const meta = getTableMeta(model);
  const delegate = prisma[model.charAt(0).toLowerCase() + model.slice(1)];
  const ids = targets.map((target) => target[target_key]);
  if (new Set(ids).size !== ids.length)
    throw new BadRequestException('Duplicate link selections.');
  const existing: Record<string, any>[] = await delegate.findMany({ where: { [parent_key]: parent_id } });
  const by_target = new Map(existing.map((row) => [row[target_key], row]));
  await delegate.deleteMany({ where: { [parent_key]: parent_id, ...(ids.length ? { [target_key]: { notIn: ids } } : {}) } });
  const creates: Record<string, any>[] = [];
  for (const target of targets) {
    const values = { ...data(target), [parent_key]: parent_id, [target_key]: target[target_key] };
    const previous = by_target.get(target[target_key]);
    if (!previous)
      creates.push(values);
    else if (Object.entries(values).some(([key, value]) => previous[key] !== value))
      await delegate.update({ where: { [meta.primary_key]: previous[meta.primary_key] }, data: values });
  }
  if (creates.length)
    await delegate.createMany({ data: creates });
};
