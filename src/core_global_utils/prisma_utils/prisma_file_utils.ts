import { BadRequestException } from '@nestjs/common';
import type { CoreStorageFileCustomService, StorageDeleteFile } from 'src/core/core_storage_file/core_storage_file_custom.service';
import { FileProvider, FileType } from 'src/core_document/EnumsDB';
import type { BaseFileDTO } from 'src/core_global_utils/zod_utils/zod_base_schema';
import { d_int, d_json_object, d_string } from 'src/core_global_utils/zod_utils/zod_data_utils';
import type { ModelName } from 'src/core_table/table_config';
import { MYTABLE, getTableMeta } from 'src/core_table/table_config';
// Models
export type FileReference = {
  model: ModelName;
  id: string;
  key_field: string;
};
export type FileInput = BaseFileDTO & {
  usage_type: string;
  status: string;
  [field: string]: unknown;
};
const table = (prisma: any, model: ModelName) => prisma[model.charAt(0).toLowerCase() + model.slice(1)];
// File Data
export const file_data = (file: BaseFileDTO): Record<string, any> => ({

  file_type: file.file_type,

  file_url: d_string(file.file_url),

  file_key: d_string(file.file_key),

  file_name: d_string(file.file_name),

  file_description: d_string(file.file_description),

  file_size: d_int(file.file_size),

  file_metadata: d_json_object(file.file_metadata),

  file_provider: file.file_provider,

});
export const inline_file_data = (dto: Record<string, any>, prefix: string): Record<string, any> => dto[prefix + '_key'] === undefined ? {} : Object.fromEntries(Object.entries(file_data({

  file_type: dto[prefix + '_file_type'],
  file_url: dto[prefix + '_url'],

  file_key: dto[prefix + '_key'],
  file_name: dto[prefix + '_name'],

  file_description: dto[prefix + '_description'],
  file_size: dto[prefix + '_size'],

  file_metadata: dto[prefix + '_metadata'],
  file_provider: dto[prefix + '_file_provider'],

})).map(([key, value]) => [prefix + '_' + key.replace(/^file_/, key === 'file_type' || key === 'file_provider' ? 'file_' : ''), value]));
export const empty_inline_file_data = (prefix: string): Record<string, any> => inline_file_data({

  [prefix + '_file_type']: FileType.NoFile,
  [prefix + '_url']: '',
  [prefix + '_key']: '',

  [prefix + '_name']: '',
  [prefix + '_description']: '',
  [prefix + '_size']: 0,

  [prefix + '_metadata']: {},
  [prefix + '_file_provider']: FileProvider.NoFileProvider,

}, prefix);
export const removed_inline_files = (model: ModelName, old_data: Record<string, any> | null, new_data: Record<string, any>): StorageDeleteFile[] => old_data ? getTableMeta(model).file_keys.flatMap(({ key_field, provider_field }) => old_data[key_field] && (old_data[key_field] !== new_data[key_field] || old_data[provider_field] !== new_data[provider_field])
  ? [
    { file_key: old_data[key_field], file_provider: old_data[provider_field] }
  ] : []) : [];
// Ownership
export const validate_file_ownership = async (prisma: any, files: readonly StorageDeleteFile[], exclusions: readonly FileReference[] = []): Promise<void> => {
  const used = new Set<string>();
  for (const file of files) {
    if (!file.file_key)
      continue;
    if (file.file_provider === FileProvider.NoFileProvider)
      throw new BadRequestException('File provider is required.');
    const identity = JSON.stringify([file.file_provider, file.file_key]);
    if (used.has(identity))
      throw new BadRequestException('A storage file cannot be assigned more than once.');
    used.add(identity);
    for (const model of Object.keys(MYTABLE) as ModelName[]) {
      if (model === 'StorageFile')
        continue; // Pending-upload registry is not an attachment owner.
      const meta = getTableMeta(model);
      for (const mapping of meta.file_keys) {
        const ids = exclusions.filter((ref) => ref.model === model && ref.key_field === mapping.key_field).map((ref) => ref.id);
        const row = await table(prisma, model).findFirst({

          where: {

            [mapping.key_field]: file.file_key,
            [mapping.provider_field]: file.file_provider,

            ...(ids.length ? { NOT: { [meta.primary_key]: { in: ids } } } : {})

          },

          select: { [meta.primary_key]: true },

        });
        if (row)
          throw new BadRequestException('This storage file is already attached to another record.');
      }
    }
  }
};
// Child Files
export const sync_child_files = async ({ prisma, model, parent_key, parent_id, files, parent_data }: {
  prisma: any;
  model: ModelName;
  parent_key: string;
  parent_id: string;
  files?: readonly FileInput[];
  parent_data: Record<string, any>;
}): Promise<StorageDeleteFile[]> => {
  if (files === undefined)
    return [];
  const meta = getTableMeta(model);
  const delegate = table(prisma, model);
  const old_rows: Record<string, any>[] = await delegate.findMany({ where: { [parent_key]: parent_id } });
  const old = new Map(old_rows.map((row) => [row[meta.primary_key], row]));
  const retained = new Set<string>();
  for (const file of files) {
    const id = file[meta.primary_key] as string | undefined;
    if (id) {
      if (!old.has(id))
        throw new BadRequestException('File does not belong to this parent.');
      if (retained.has(id))
        throw new BadRequestException('Duplicate file ID.');
      retained.add(id);
    }
  }
  const removed: StorageDeleteFile[] = [];
  for (const file of files) {
    const id = file[meta.primary_key] as string | undefined;
    const previous = id ? old.get(id) : undefined;
    if (previous?.file_key && (previous.file_key !== file.file_key || previous.file_provider !== file.file_provider))
      removed.push({ file_key: previous.file_key, file_provider: previous.file_provider });
    const data = {
      ...file_data(file),
      usage_type: d_string(file.usage_type),
      status: file.status,
      ...parent_data,
      [parent_key]: parent_id
    };
    if (id)
      await delegate.update({ where: { [meta.primary_key]: id, [parent_key]: parent_id }, data });
    else
      await delegate.create({ data });
  }
  const deleted = old_rows.filter((row) => !retained.has(row[meta.primary_key]));
  if (deleted.length) {
    removed.push(...deleted.filter((row) => row.file_key).map((row) => ({ file_key: row.file_key, file_provider: row.file_provider })));
    await delegate.deleteMany({ where: { [parent_key]: parent_id, [meta.primary_key]: { in: deleted.map((row) => row[meta.primary_key]) } } });
  }
  return removed;
};
// Storage Cleanup
export const cleanup_storage_files = async (prisma: any, storage: CoreStorageFileCustomService, files: readonly StorageDeleteFile[]): Promise<string[]> => {
  const unique = [...new Map(files.filter((file) => file.file_key).map((file) => [JSON.stringify([file.file_provider, file.file_key]), file])).values()];
  const removable: StorageDeleteFile[] = [];
  for (const file of unique) {
    let referenced = false;
    for (const model of Object.keys(MYTABLE) as ModelName[]) {
      if (model === 'StorageFile')
        continue;
      const meta = getTableMeta(model);
      for (const mapping of meta.file_keys) {
        if (await table(prisma, model).findFirst({
          where: { [mapping.key_field]: file.file_key, [mapping.provider_field]: file.file_provider },
          select: { [meta.primary_key]: true }
        })) {
          referenced = true;
          break;
        }
      }
      if (referenced)
        break;
    }
    if (!referenced)
      removable.push(file);
  }
  if (!removable.length)
    return [];
  const result = await storage.delete_files(removable);
  return result.failed ? (result.errors.length ? result.errors : ['Storage cleanup failed.']) : [];
};
