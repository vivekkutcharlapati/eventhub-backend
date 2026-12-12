import { z } from 'zod';
import { FileProvider, FileType, Status } from 'src/core_document/EnumsDB';
import {
  PAGING,
  LoadChild,
  LoadParents,
  OrderBy,
  LoadChildCount,
} from 'src/core_document/EnumsBase';

import {
  single_select_optional,
  z_string_mandatory,
  z_string_optional,
  z_string_array_optional,
  z_int_optional,
  z_enum_mandatory,
  z_enum_optional,
  z_enum_array_optional,
  z_json_object_mandatory,
  z_json_object_optional,
} from './zod_schema_utils';

// Query Schemas
export const OrderBySchema = z.array(
  z.object({
    field: z_string_mandatory('Order Field', '', {
      trim: true,
      max_length: 1000,
    }),
    direction: z_enum_mandatory('Order Direction', OrderBy),
  }),
);
export type OrderByType = z.infer<typeof OrderBySchema>;

export const QueryOrderBySchema = z.array(z.record(z.string(), OrderBySchema));
export const QueryFieldsSchema = z.array(
  z.record(
    z.string(),
    z_string_array_optional(
      'Fields List',
      [],
      { max_items: 1000, unique: false },
      { trim: true, max_length: 1000 },
    ),
  ),
);
export const QueryWhereSchema = z.array(
  z.record(z.string(), z_json_object_mandatory('Where Conditions')),
);

export const TableAliasesSchema = z.array(
  z.object({
    table: z_string_mandatory('Table Name', '', { max_length: 255 }),
    alias: z_string_mandatory('Alias Name', '', { max_length: 255 }),
  }),
);

// Base Query Schema
export const BaseQuerySchema = z.object({
  search: z_string_optional('Search', '', { max_length: 255 }),
  status: z_enum_array_optional('Status', Status, Object.values(Status), {
    unique: true,
  }),
  paging: z_enum_optional('Paging', PAGING, PAGING.Yes),
  page_count: z_int_optional('Page Count', 100, {
    min_value: 1,
    max_value: 10000,
    coerce: true,
  }),
  page_index: z_int_optional('Page Index', 0, {
    min_value: 0,
    max_value: 10000,
    coerce: true,
  }),

  load_parents: z_enum_optional('Load Parents', LoadParents, LoadParents.No),
  load_parents_list: z_string_array_optional(
    'Load Parents List',
    [],
    { max_items: 1000, unique: false },
    { trim: true, max_length: 1000 },
  ),
  load_child: z_enum_optional('Load Child', LoadChild, LoadChild.No, [
    LoadChild.Yes,
    LoadChild.No,
    LoadChild.Custom,
  ]),
  load_child_list: z_string_array_optional(
    'Load Child List',
    [],
    { max_items: 1000, unique: false },
    { trim: true, max_length: 1000 },
  ),
  load_child_count: z_enum_optional(
    'Load Child Count',
    LoadChildCount,
    LoadChildCount.No,
  ),
  load_child_count_list: z_string_array_optional(
    'Load Child Count List',
    [],
    { max_items: 1000, unique: false },
    { trim: true, max_length: 1000 },
  ),

  order_by: QueryOrderBySchema.prefault([]),
  fields: QueryFieldsSchema.prefault([]),
  where: QueryWhereSchema.prefault([]),
  table_aliases: TableAliasesSchema.prefault([]),

  date_format_id: single_select_optional('Date Format'),
  time_zone_id: single_select_optional('Time Zone'),
});
export type BaseQueryDTO = z.infer<typeof BaseQuerySchema>;

// File Types
export const FILETYPE_MIME: Record<FileType, string | undefined> = {
  NoFile: undefined,
  Image: 'image/*',
  Video: 'video/*',
  PDF: 'application/pdf',
  Excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

// File Presigned URL Schema
export const FilePresignedUrlSchema = z.object({
  file_name: z_string_mandatory('File Name', '', { max_length: 255 }),
  file_type: z_enum_mandatory('File Type', FileType),
});
export type FilePresignedUrlDTO = z.infer<typeof FilePresignedUrlSchema>;

// Base File Schema
export const BaseFileSchema = z.object({
  file_type: z_enum_optional('File Type', FileType, FileType.NoFile),
  file_url: z_string_optional('File URL', '', { max_length: 300 }),
  file_key: z_string_optional('File Key', '', { max_length: 300 }),
  file_name: z_string_optional('File Name', '', { max_length: 300 }),
  file_description: z_string_optional('File Description', '', {
    max_length: 2000,
  }),
  file_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  file_metadata: z_json_object_optional('File Metadata', {}),
  file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),
});
export type BaseFileDTO = z.infer<typeof BaseFileSchema>;
