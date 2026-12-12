import { z } from 'zod';
import {
  Status,
  YesNo,
  FileType,
  FileProvider,
  ExecutionStatus,
  RunType,
  APIAuthType,
  APISyncRunType,
  MessagePurpose,
  MessageEvent,
  MessageContentType,
  MessageSendStatus,
  MessageDeliveryStatus,
  VendorState,
  ContactState,
  DocumentState,
  ExpenseState,
  VendorLabel,
  EmployeeState,
  EmployeeEmploymentType,
  EmployeeWeekDay,
  EmployeeAddressType,
  EmployeeDocumentType,
  EmployeeTaskState,
  EmployeeTaskPriority,
  EmployeeTaskLabel,
  EmployeeAttendanceState,
  EmployeeCheckInSource,
  EmployeeBreakType,
  EmployeeMeetingState,
  EmployeeMeetingMode,
  EmployeeMeetingParticipantRole,
  EmployeeMeetingResponseState,
} from './EnumsDB';
import { BaseQuerySchema } from 'src/core_global_utils/zod_utils/zod_base_schema';
import {
  multi_select_mandatory,
  multi_select_optional,
  single_select_mandatory,
  single_select_optional,
  z_boolean_optional,
  z_date_mandatory,
  z_date_optional,
  z_date_time_mandatory,
  z_date_time_optional,
  z_enum_array_optional,
  z_enum_mandatory,
  z_enum_optional,
  z_float_array_optional,
  z_float_mandatory,
  z_float_optional,
  z_int_array_optional,
  z_int_mandatory,
  z_int_optional,
  z_json_array_optional,
  z_json_object_optional,
  z_string_array_optional,
  z_string_mandatory,
  z_string_optional,
  z_time_mandatory,
  z_time_optional,
} from 'src/core_global_utils/zod_utils/zod_schema_utils';

// Reviewed schemas for the core and vendor Prisma models.
// Ordinary write fields use their annotated defaults, subject to validation.
// Custom-update fields use direct helpers and their annotated defaults.
// Inline-file fields use their helper defaults.
// Omitted link inputs preserve existing values.

// Core - Storage File Schemas

// StorageFile Schemas
export const StorageFileSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  file_extension: z_string_optional('File Extension', '', {
    trim: true,
    min_length: 0,
    max_length: 20,
    case: 'preserve',
  }),

  // Other Field Details

  // File Details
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

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type StorageFileDTO = z.infer<typeof StorageFileSchema>;

export const StorageFileQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  storage_file_ids: multi_select_optional('StorageFile'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type StorageFileQueryDTO = z.infer<typeof StorageFileQuerySchema>;

// Core - Date Time Schemas

// TimeZone Schemas
export const TimeZoneSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  time_zone_code: z_string_mandatory('Time Zone Code', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  time_zone_identifier: z_string_mandatory('Time Zone Identifier', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  time_zone_abbreviation: z_string_optional('Time Zone Abbreviation', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  time_zone_offset: z_string_optional('Time Zone Offset', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  time_zone_offset_seconds: z_int_optional('Time Zone Offset Seconds', 0, {
    min_value: -86400,
    max_value: 86400,
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type TimeZoneDTO = z.infer<typeof TimeZoneSchema>;

export const TimeZoneQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  time_zone_ids: multi_select_optional('TimeZone'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type TimeZoneQueryDTO = z.infer<typeof TimeZoneQuerySchema>;

// DateFormat Schemas
export const DateFormatSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  date_format_date: z_string_mandatory('Date Format Date', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  date_format_time: z_string_mandatory('Date Format Time', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type DateFormatDTO = z.infer<typeof DateFormatSchema>;

export const DateFormatQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  date_format_ids: multi_select_optional('DateFormat'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type DateFormatQueryDTO = z.infer<typeof DateFormatQuerySchema>;

// Core - Cron Job Schemas

// CronJobList Schemas
export const CronJobListSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  app_name: z_string_mandatory('App Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  job_name: z_string_mandatory('Job Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  category_name: z_string_optional('Category Name', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  sub_category_name: z_string_optional('Sub Category Name', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  job_description: z_string_optional('Job Description', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  cron_name: z_string_mandatory('Cron Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  cron_expression: z_string_optional('Cron Expression', '', {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'preserve',
  }),
  cron_expression_description: z_string_optional(
    'Cron Expression Description',
    '',
    { trim: true, min_length: 0, max_length: 200, case: 'preserve' },
  ),
  is_enabled: z_enum_optional('Is Enabled', YesNo, YesNo.Yes),
  next_run_date_time: z_date_time_optional('Next Run Date Time', null, {}),
  run_type: z_enum_optional('Run Type', RunType, RunType.SCHEDULED),
  execution_status: z_enum_optional(
    'Execution Status',
    ExecutionStatus,
    ExecutionStatus.REGISTERED,
  ),
  start_date_time: z_date_time_optional('Start Date Time', null, {}),
  end_date_time: z_date_time_optional('End Date Time', null, {}),
  success_details: z_string_optional('Success Details', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),
  error_details: z_string_optional('Error Details', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type CronJobListDTO = z.infer<typeof CronJobListSchema>;

export const CronJobListQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  cron_job_ids: multi_select_optional('CronJobList'),

  // Relations - Parent

  // Enum Filters
  is_enabled: z_enum_array_optional('Is Enabled', YesNo, [], { unique: true }),
  run_type: z_enum_array_optional('Run Type', RunType, [], { unique: true }),
  execution_status: z_enum_array_optional(
    'Execution Status',
    ExecutionStatus,
    [],
    { unique: true },
  ),

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type CronJobListQueryDTO = z.infer<typeof CronJobListQuerySchema>;

// CronJobLog Schemas
export const CronJobLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  run_type: z_enum_optional('Run Type', RunType, RunType.SCHEDULED),
  execution_status: z_enum_optional(
    'Execution Status',
    ExecutionStatus,
    ExecutionStatus.FIRED,
  ),
  start_date_time: z_date_time_optional('Start Date Time', null, {}),
  end_date_time: z_date_time_optional('End Date Time', null, {}),
  error_details: z_string_optional('Error Details', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),
  success_details: z_string_optional('Success Details', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  cron_job_id: single_select_mandatory('CronJobList'),

  // Relations - Child
});
export type CronJobLogDTO = z.infer<typeof CronJobLogSchema>;

export const CronJobLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  cron_job_log_ids: multi_select_optional('CronJobLog'),

  // Relations - Parent
  cron_job_ids: multi_select_optional('CronJobList'),

  // Enum Filters
  run_type: z_enum_array_optional('Run Type', RunType, [], { unique: true }),
  execution_status: z_enum_array_optional(
    'Execution Status',
    ExecutionStatus,
    [],
    { unique: true },
  ),

  // Date Filters
  start_date_time_from: z_date_time_optional('Start Date Time From', null, {}),
  start_date_time_to: z_date_time_optional('Start Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type CronJobLogQueryDTO = z.infer<typeof CronJobLogQuerySchema>;

// Core - External API - Data Share Schemas

// ApiDataShareManagement Schemas
export const ApiDataShareManagementSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  api_name: z_string_mandatory('Api Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  vendor_name: z_string_mandatory('Vendor Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  description: z_string_optional('Description', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),
  is_enabled: z_enum_optional('Is Enabled', YesNo, YesNo.Yes),
  auth_type: z_enum_optional('Auth Type', APIAuthType, APIAuthType.API_KEY),
  api_keys: z_string_array_optional(
    'Api Keys',
    [],
    { max_items: 100, unique: true },
    { trim: true, min_length: 1, max_length: 300, case: 'preserve' },
  ),
  usernames: z_string_array_optional(
    'Usernames',
    [],
    { max_items: 100, unique: true },
    { trim: true, min_length: 1, max_length: 300, case: 'preserve' },
  ),
  passwords: z_string_array_optional(
    'Passwords',
    [],
    { max_items: 100, unique: true },
    { trim: true, min_length: 1, max_length: 300, case: 'preserve' },
  ),
  rate_limit_rpm: z_int_optional('Rate Limit Rpm', 10, {
    min_value: 1,
    max_value: 2147483647,
  }),
  allowed_ips: z_string_array_optional(
    'Allowed Ips',
    [],
    { max_items: 100, unique: true },
    { trim: true, min_length: 1, max_length: 300, case: 'preserve' },
  ),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type ApiDataShareManagementDTO = z.infer<
  typeof ApiDataShareManagementSchema
>;

export const ApiDataShareManagementQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  api_data_share_ids: multi_select_optional('ApiDataShareManagement'),

  // Relations - Parent

  // Enum Filters
  is_enabled: z_enum_array_optional('Is Enabled', YesNo, [], { unique: true }),
  auth_type: z_enum_array_optional('Auth Type', APIAuthType, [], {
    unique: true,
  }),

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type ApiDataShareManagementQueryDTO = z.infer<
  typeof ApiDataShareManagementQuerySchema
>;

// ApiDataShareHitLog Schemas
export const ApiDataShareHitLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  request_id: z_string_optional('Request Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  ip_address: z_string_optional('Ip Address', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  user_agent: z_string_optional('User Agent', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),
  is_auth_success: z_enum_optional('Is Auth Success', YesNo, YesNo.No),
  failed_message: z_string_optional('Failed Message', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  api_data_share_id: single_select_mandatory('ApiDataShareManagement'),

  // Relations - Child
});
export type ApiDataShareHitLogDTO = z.infer<typeof ApiDataShareHitLogSchema>;

export const ApiDataShareHitLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  api_data_share_hit_log_ids: multi_select_optional('ApiDataShareHitLog'),

  // Relations - Parent
  api_data_share_ids: multi_select_optional('ApiDataShareManagement'),

  // Enum Filters
  is_auth_success: z_enum_array_optional('Is Auth Success', YesNo, [], {
    unique: true,
  }),

  // Date Filters
  request_date_time_from: z_date_time_optional(
    'Request Date Time From',
    null,
    {},
  ),
  request_date_time_to: z_date_time_optional('Request Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type ApiDataShareHitLogQueryDTO = z.infer<
  typeof ApiDataShareHitLogQuerySchema
>;

// Core - External API - Data Push Schemas

// ApiDataPushManagement Schemas
export const ApiDataPushManagementSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  api_name: z_string_mandatory('Api Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  vendor_name: z_string_mandatory('Vendor Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  description: z_string_optional('Description', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),
  is_enabled: z_enum_optional('Is Enabled', YesNo, YesNo.Yes),
  frequency_seconds: z_int_optional('Frequency Seconds', 60, {
    min_value: 1,
    max_value: 2147483647,
  }),
  last_run_date_time: z_date_time_optional('Last Run Date Time', null, {}),
  last_run_status: z_enum_optional('Last Run Status', YesNo, YesNo.No),
  last_run_message: z_string_optional('Last Run Message', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type ApiDataPushManagementDTO = z.infer<
  typeof ApiDataPushManagementSchema
>;

export const ApiDataPushManagementQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  api_data_push_ids: multi_select_optional('ApiDataPushManagement'),

  // Relations - Parent

  // Enum Filters
  is_enabled: z_enum_array_optional('Is Enabled', YesNo, [], { unique: true }),
  last_run_status: z_enum_array_optional('Last Run Status', YesNo, [], {
    unique: true,
  }),

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type ApiDataPushManagementQueryDTO = z.infer<
  typeof ApiDataPushManagementQuerySchema
>;

// ApiDataPushHitLog Schemas
export const ApiDataPushHitLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  run_date_time: z_date_time_optional('Run Date Time', null, {}),
  run_status: z_enum_optional('Run Status', YesNo, YesNo.No),
  run_message: z_string_optional('Run Message', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  api_data_push_id: single_select_mandatory('ApiDataPushManagement'),

  // Relations - Child
});
export type ApiDataPushHitLogDTO = z.infer<typeof ApiDataPushHitLogSchema>;

export const ApiDataPushHitLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  api_data_push_hit_log_ids: multi_select_optional('ApiDataPushHitLog'),

  // Relations - Parent
  api_data_push_ids: multi_select_optional('ApiDataPushManagement'),

  // Enum Filters
  run_status: z_enum_array_optional('Run Status', YesNo, [], { unique: true }),

  // Date Filters
  run_date_time_from: z_date_time_optional('Run Date Time From', null, {}),
  run_date_time_to: z_date_time_optional('Run Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type ApiDataPushHitLogQueryDTO = z.infer<
  typeof ApiDataPushHitLogQuerySchema
>;

// Core - External API - Data Sync Schemas

// ApiDataSyncManagement Schemas
export const ApiDataSyncManagementSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  api_name: z_string_mandatory('Api Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  vendor_name: z_string_mandatory('Vendor Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  description: z_string_optional('Description', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),
  is_enabled: z_enum_optional('Is Enabled', YesNo, YesNo.Yes),
  frequency_seconds: z_int_optional('Frequency Seconds', 60, {
    min_value: 1,
    max_value: 2147483647,
  }),
  last_run_date_time: z_date_time_optional('Last Run Date Time', null, {}),
  last_run_status: z_enum_optional('Last Run Status', YesNo, YesNo.No),
  last_run_message: z_string_optional('Last Run Message', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type ApiDataSyncManagementDTO = z.infer<
  typeof ApiDataSyncManagementSchema
>;

export const ApiDataSyncManagementQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  api_data_sync_ids: multi_select_optional('ApiDataSyncManagement'),

  // Relations - Parent

  // Enum Filters
  is_enabled: z_enum_array_optional('Is Enabled', YesNo, [], { unique: true }),
  last_run_status: z_enum_array_optional('Last Run Status', YesNo, [], {
    unique: true,
  }),

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type ApiDataSyncManagementQueryDTO = z.infer<
  typeof ApiDataSyncManagementQuerySchema
>;

// ApiDataSyncRunLog Schemas
export const ApiDataSyncRunLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  run_type: z_enum_optional(
    'Run Type',
    APISyncRunType,
    APISyncRunType.Scheduled,
  ),
  run_status: z_enum_optional('Run Status', YesNo, YesNo.No),
  run_message: z_string_optional('Run Message', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  api_data_sync_id: single_select_mandatory('ApiDataSyncManagement'),

  // Relations - Child
});
export type ApiDataSyncRunLogDTO = z.infer<typeof ApiDataSyncRunLogSchema>;

export const ApiDataSyncRunLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  api_data_sync_run_log_ids: multi_select_optional('ApiDataSyncRunLog'),

  // Relations - Parent
  api_data_sync_ids: multi_select_optional('ApiDataSyncManagement'),

  // Enum Filters
  run_type: z_enum_array_optional('Run Type', APISyncRunType, [], {
    unique: true,
  }),
  run_status: z_enum_array_optional('Run Status', YesNo, [], { unique: true }),

  // Date Filters
  run_date_time_from: z_date_time_optional('Run Date Time From', null, {}),
  run_date_time_to: z_date_time_optional('Run Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type ApiDataSyncRunLogQueryDTO = z.infer<
  typeof ApiDataSyncRunLogQuerySchema
>;

// Core - Website Schemas

// ContactUsDetail Schemas
export const ContactUsDetailSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  mobile_number: z_string_optional('Mobile Number', '', {
    trim: true,
    min_length: 0,
    max_length: 15,
    case: 'preserve',
  }),
  email: z_string_optional('Email', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  facebook_link: z_string_optional('Facebook Link', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  twitter_link: z_string_optional('Twitter Link', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  instagram_link: z_string_optional('Instagram Link', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  youtube_link: z_string_optional('Youtube Link', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  linkedin_link: z_string_optional('Linkedin Link', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  pinterest_link: z_string_optional('Pinterest Link', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  whats_app_chat_url: z_string_optional('Whats App Chat Url', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  telegram_chat_url: z_string_optional('Telegram Chat Url', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type ContactUsDetailDTO = z.infer<typeof ContactUsDetailSchema>;

export const ContactUsDetailQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  contact_us_details_ids: multi_select_optional('ContactUsDetail'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type ContactUsDetailQueryDTO = z.infer<
  typeof ContactUsDetailQuerySchema
>;

// FAQ Schemas
export const FAQSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  faq_section: z_string_optional('Faq Section', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  faq_header: z_string_optional('Faq Header', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  faq_content: z_string_optional('Faq Content', '', {
    trim: true,
    min_length: 0,
    max_length: 2000,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type FAQDTO = z.infer<typeof FAQSchema>;

export const FAQQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  faq_ids: multi_select_optional('FAQ'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type FAQQueryDTO = z.infer<typeof FAQQuerySchema>;

// StaticPage Schemas
export const StaticPageSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  page_name: z_string_optional('Page Name', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  page_code: z_string_optional('Page Code', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  page_url: z_string_optional('Page Url', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  page_content: z_string_optional('Page Content', '', {
    trim: true,
    min_length: 0,
    max_length: 5000,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type StaticPageDTO = z.infer<typeof StaticPageSchema>;

export const StaticPageQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  static_page_ids: multi_select_optional('StaticPage'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type StaticPageQueryDTO = z.infer<typeof StaticPageQuerySchema>;

// Core - Health Schemas

// HealthLog Schemas
export const HealthLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  hour_of_the_day: z_int_optional('Hour Of The Day', 0, {
    min_value: 0,
    max_value: 23,
  }),
  system_uptime_seconds: z_float_optional('System Uptime Seconds', null, {
    min_value: 0,
    max_value: 9007199254740991,
    decimal_places: 0,
    rounding: 'reject',
  }),
  cpu_core_count: z_int_optional('Cpu Core Count', null, {
    min_value: 0,
    max_value: 2147483647,
  }),
  cpu_usage_percent: z_float_optional('Cpu Usage Percent', null, {
    min_value: 0,
    max_value: 100,
    decimal_places: 2,
    rounding: 'round',
  }),
  ram_total_bytes: z_float_optional('Ram Total Bytes', null, {
    min_value: 0,
    max_value: 9007199254740991,
    decimal_places: 0,
    rounding: 'reject',
  }),
  ram_available_bytes: z_float_optional('Ram Available Bytes', null, {
    min_value: 0,
    max_value: 9007199254740991,
    decimal_places: 0,
    rounding: 'reject',
  }),
  ram_used_bytes: z_float_optional('Ram Used Bytes', null, {
    min_value: 0,
    max_value: 9007199254740991,
    decimal_places: 0,
    rounding: 'reject',
  }),
  ram_used_percent: z_float_optional('Ram Used Percent', null, {
    min_value: 0,
    max_value: 100,
    decimal_places: 2,
    rounding: 'round',
  }),
  disk_path: z_string_optional('Disk Path', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  disk_total_bytes: z_float_optional('Disk Total Bytes', null, {
    min_value: 0,
    max_value: 9007199254740991,
    decimal_places: 0,
    rounding: 'reject',
  }),
  disk_used_bytes: z_float_optional('Disk Used Bytes', null, {
    min_value: 0,
    max_value: 9007199254740991,
    decimal_places: 0,
    rounding: 'reject',
  }),
  disk_available_bytes: z_float_optional('Disk Available Bytes', null, {
    min_value: 0,
    max_value: 9007199254740991,
    decimal_places: 0,
    rounding: 'reject',
  }),
  disk_used_percent: z_float_optional('Disk Used Percent', null, {
    min_value: 0,
    max_value: 100,
    decimal_places: 2,
    rounding: 'round',
  }),
  postgres_is_connected: z_enum_optional('Postgres Is Connected', YesNo, null),
  postgres_database_size_bytes: z_float_optional(
    'Postgres Database Size Bytes',
    null,
    {
      min_value: 0,
      max_value: 9007199254740991,
      decimal_places: 0,
      rounding: 'reject',
    },
  ),
  postgres_query_latency_ms: z_float_optional(
    'Postgres Query Latency Ms',
    null,
    {
      min_value: 0,
      max_value: 9007199254740991,
      decimal_places: 2,
      rounding: 'round',
    },
  ),
  postgres_connections_total: z_int_optional(
    'Postgres Connections Total',
    null,
    { min_value: 0, max_value: 2147483647 },
  ),
  postgres_connections_active: z_int_optional(
    'Postgres Connections Active',
    null,
    { min_value: 0, max_value: 2147483647 },
  ),
  postgres_connections_idle: z_int_optional('Postgres Connections Idle', null, {
    min_value: 0,
    max_value: 2147483647,
  }),
  postgres_connections_idle_in_transaction: z_int_optional(
    'Postgres Connections Idle In Transaction',
    null,
    { min_value: 0, max_value: 2147483647 },
  ),
  total_requests_served: z_float_optional('Total Requests Served', null, {
    min_value: 0,
    max_value: 9007199254740991,
    decimal_places: 0,
    rounding: 'reject',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type HealthLogDTO = z.infer<typeof HealthLogSchema>;

export const HealthLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  health_log_ids: multi_select_optional('HealthLog'),

  // Relations - Parent

  // Enum Filters
  postgres_is_connected: z_enum_array_optional(
    'Postgres Is Connected',
    YesNo,
    [],
    { unique: true },
  ),

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type HealthLogQueryDTO = z.infer<typeof HealthLogQuerySchema>;

// Core - Communication - Email Schemas

// MailLog Schemas
export const MailLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  user_id: z_string_optional('User Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  user_type: z_string_mandatory('User Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  name: z_string_optional('Name', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  email: z_string_mandatory('Email', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  mobile: z_string_optional('Mobile', '', {
    trim: true,
    min_length: 0,
    max_length: 15,
    case: 'preserve',
  }),
  purpose: z_enum_mandatory('Purpose', MessagePurpose, MessagePurpose.OTP),
  event: z_enum_mandatory('Event', MessageEvent, MessageEvent.LOGIN_OTP),
  provider_type: z_string_mandatory('Provider Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  sender: z_string_optional('Sender', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  subject: z_string_mandatory('Subject', '', {
    trim: true,
    min_length: 1,
    max_length: 300,
    case: 'preserve',
  }),
  content_type: z_enum_optional(
    'Content Type',
    MessageContentType,
    MessageContentType.HTML,
  ),
  full_message: z_string_mandatory('Full Message', '', {
    trim: true,
    min_length: 1,
    max_length: 1000000,
    case: 'preserve',
  }),
  template_id: z_string_optional('Template Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  provider_template_id: z_string_optional('Provider Template Id', '', {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'preserve',
  }),
  template_variables: z_json_object_optional('Template Variables', {}),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type MailLogDTO = z.infer<typeof MailLogSchema>;

export const MailLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  mail_log_ids: multi_select_optional('MailLog'),

  // Relations - Parent

  // Enum Filters
  purpose: z_enum_array_optional('Purpose', MessagePurpose, [], {
    unique: true,
  }),
  event: z_enum_array_optional('Event', MessageEvent, [], { unique: true }),
  content_type: z_enum_array_optional('Content Type', MessageContentType, [], {
    unique: true,
  }),
  send_status: z_enum_array_optional('Send Status', MessageSendStatus, [], {
    unique: true,
  }),
  delivery_status: z_enum_array_optional(
    'Delivery Status',
    MessageDeliveryStatus,
    [],
    { unique: true },
  ),

  // Date Filters
  send_date_time_from: z_date_time_optional('Send Date Time From', null, {}),
  send_date_time_to: z_date_time_optional('Send Date Time To', null, {}),
  delivery_date_time_from: z_date_time_optional(
    'Delivery Date Time From',
    null,
    {},
  ),
  delivery_date_time_to: z_date_time_optional(
    'Delivery Date Time To',
    null,
    {},
  ),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type MailLogQueryDTO = z.infer<typeof MailLogQuerySchema>;

// Core - Communication - SMS Schemas

// SMSLog Schemas
export const SMSLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  user_id: z_string_optional('User Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  user_type: z_string_mandatory('User Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  name: z_string_optional('Name', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  email: z_string_optional('Email', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  mobile: z_string_mandatory('Mobile', '', {
    trim: true,
    min_length: 1,
    max_length: 15,
    case: 'preserve',
  }),
  purpose: z_enum_mandatory('Purpose', MessagePurpose, MessagePurpose.OTP),
  event: z_enum_mandatory('Event', MessageEvent, MessageEvent.LOGIN_OTP),
  provider_type: z_string_mandatory('Provider Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  sender: z_string_optional('Sender', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  full_message: z_string_mandatory('Full Message', '', {
    trim: true,
    min_length: 1,
    max_length: 1000000,
    case: 'preserve',
  }),
  template_id: z_string_optional('Template Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  provider_template_id: z_string_optional('Provider Template Id', '', {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'preserve',
  }),
  template_variables: z_json_object_optional('Template Variables', {}),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type SMSLogDTO = z.infer<typeof SMSLogSchema>;

export const SMSLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  sms_log_ids: multi_select_optional('SMSLog'),

  // Relations - Parent

  // Enum Filters
  purpose: z_enum_array_optional('Purpose', MessagePurpose, [], {
    unique: true,
  }),
  event: z_enum_array_optional('Event', MessageEvent, [], { unique: true }),
  send_status: z_enum_array_optional('Send Status', MessageSendStatus, [], {
    unique: true,
  }),
  delivery_status: z_enum_array_optional(
    'Delivery Status',
    MessageDeliveryStatus,
    [],
    { unique: true },
  ),

  // Date Filters
  send_date_time_from: z_date_time_optional('Send Date Time From', null, {}),
  send_date_time_to: z_date_time_optional('Send Date Time To', null, {}),
  delivery_date_time_from: z_date_time_optional(
    'Delivery Date Time From',
    null,
    {},
  ),
  delivery_date_time_to: z_date_time_optional(
    'Delivery Date Time To',
    null,
    {},
  ),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type SMSLogQueryDTO = z.infer<typeof SMSLogQuerySchema>;

// Core - Communication - WhatsApp Schemas

// WhatsAppLog Schemas
export const WhatsAppLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  user_id: z_string_optional('User Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  user_type: z_string_mandatory('User Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  name: z_string_optional('Name', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  email: z_string_optional('Email', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  mobile: z_string_mandatory('Mobile', '', {
    trim: true,
    min_length: 1,
    max_length: 15,
    case: 'preserve',
  }),
  purpose: z_enum_mandatory('Purpose', MessagePurpose, MessagePurpose.OTP),
  event: z_enum_mandatory('Event', MessageEvent, MessageEvent.LOGIN_OTP),
  provider_type: z_string_mandatory('Provider Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  sender: z_string_optional('Sender', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  content_type: z_enum_optional(
    'Content Type',
    MessageContentType,
    MessageContentType.TEMPLATE,
  ),
  full_message: z_string_mandatory('Full Message', '', {
    trim: true,
    min_length: 1,
    max_length: 1000000,
    case: 'preserve',
  }),
  template_id: z_string_optional('Template Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  provider_template_id: z_string_optional('Provider Template Id', '', {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'preserve',
  }),
  template_variables: z_json_object_optional('Template Variables', {}),
  language_code: z_string_optional('Language Code', '', {
    trim: true,
    min_length: 0,
    max_length: 20,
    case: 'preserve',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type WhatsAppLogDTO = z.infer<typeof WhatsAppLogSchema>;

export const WhatsAppLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  whats_app_log_ids: multi_select_optional('WhatsAppLog'),

  // Relations - Parent

  // Enum Filters
  purpose: z_enum_array_optional('Purpose', MessagePurpose, [], {
    unique: true,
  }),
  event: z_enum_array_optional('Event', MessageEvent, [], { unique: true }),
  content_type: z_enum_array_optional('Content Type', MessageContentType, [], {
    unique: true,
  }),
  send_status: z_enum_array_optional('Send Status', MessageSendStatus, [], {
    unique: true,
  }),
  delivery_status: z_enum_array_optional(
    'Delivery Status',
    MessageDeliveryStatus,
    [],
    { unique: true },
  ),

  // Date Filters
  send_date_time_from: z_date_time_optional('Send Date Time From', null, {}),
  send_date_time_to: z_date_time_optional('Send Date Time To', null, {}),
  delivery_date_time_from: z_date_time_optional(
    'Delivery Date Time From',
    null,
    {},
  ),
  delivery_date_time_to: z_date_time_optional(
    'Delivery Date Time To',
    null,
    {},
  ),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type WhatsAppLogQueryDTO = z.infer<typeof WhatsAppLogQuerySchema>;

// Core - Communication - Push Notifications Schemas

// NotificationLog Schemas
export const NotificationLogSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  user_id: z_string_optional('User Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  user_type: z_string_mandatory('User Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  name: z_string_optional('Name', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  purpose: z_enum_mandatory('Purpose', MessagePurpose, MessagePurpose.OTP),
  event: z_enum_mandatory('Event', MessageEvent, MessageEvent.LOGIN_OTP),
  title: z_string_mandatory('Title', '', {
    trim: true,
    min_length: 1,
    max_length: 300,
    case: 'preserve',
  }),
  full_message: z_string_mandatory('Full Message', '', {
    trim: true,
    min_length: 1,
    max_length: 1000000,
    case: 'preserve',
  }),
  template_id: z_string_optional('Template Id', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  template_variables: z_json_object_optional('Template Variables', {}),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type NotificationLogDTO = z.infer<typeof NotificationLogSchema>;

export const NotificationLogQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  notification_log_ids: multi_select_optional('NotificationLog'),

  // Relations - Parent

  // Enum Filters
  purpose: z_enum_array_optional('Purpose', MessagePurpose, [], {
    unique: true,
  }),
  event: z_enum_array_optional('Event', MessageEvent, [], { unique: true }),
  is_read: z_enum_array_optional('Is Read', YesNo, [], { unique: true }),

  // Date Filters
  read_date_time_from: z_date_time_optional('Read Date Time From', null, {}),
  read_date_time_to: z_date_time_optional('Read Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type NotificationLogQueryDTO = z.infer<
  typeof NotificationLogQuerySchema
>;

// Vendor Masters Schemas

// VendorOrganisation Schemas
export const VendorOrganisationSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  organisation_name: z_string_mandatory('Organisation Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  organisation_code: z_string_optional('Organisation Code', null, {
    trim: true,
    min_length: 0,
    max_length: 40,
    case: 'upper',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorOrganisationDTO = z.infer<typeof VendorOrganisationSchema>;

export const VendorOrganisationQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_organisation_ids: multi_select_optional('VendorOrganisation'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorOrganisationQueryDTO = z.infer<
  typeof VendorOrganisationQuerySchema
>;

export const VendorOrganisationCacheSchema = z.object({
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorOrganisationCacheDTO = z.infer<
  typeof VendorOrganisationCacheSchema
>;

// VendorCategory Schemas
export const VendorCategorySchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  category_name: z_string_mandatory('Category Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  category_code: z_string_optional('Category Code', null, {
    trim: true,
    min_length: 0,
    max_length: 40,
    case: 'upper',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorCategoryDTO = z.infer<typeof VendorCategorySchema>;

export const VendorCategoryQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_category_ids: multi_select_optional('VendorCategory'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorCategoryQueryDTO = z.infer<typeof VendorCategoryQuerySchema>;

export const VendorCategoryCacheSchema = z.object({
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorCategoryCacheDTO = z.infer<typeof VendorCategoryCacheSchema>;

// VendorType Schemas
export const VendorTypeSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  type_name: z_string_mandatory('Type Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  type_code: z_string_optional('Type Code', null, {
    trim: true,
    min_length: 0,
    max_length: 40,
    case: 'upper',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorTypeDTO = z.infer<typeof VendorTypeSchema>;

export const VendorTypeQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_type_ids: multi_select_optional('VendorType'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorTypeQueryDTO = z.infer<typeof VendorTypeQuerySchema>;

export const VendorTypeCacheSchema = z.object({
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorTypeCacheDTO = z.infer<typeof VendorTypeCacheSchema>;

// VendorTag Schemas
export const VendorTagSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  tag_name: z_string_mandatory('Tag Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'lower',
  }),
  tag_code: z_string_optional('Tag Code', null, {
    trim: true,
    min_length: 0,
    max_length: 40,
    case: 'upper',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorTagDTO = z.infer<typeof VendorTagSchema>;

export const VendorTagQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_tag_ids: multi_select_optional('VendorTag'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorTagQueryDTO = z.infer<typeof VendorTagQuerySchema>;

export const VendorTagCacheSchema = z.object({
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorTagCacheDTO = z.infer<typeof VendorTagCacheSchema>;

// VendorDocumentType Schemas
export const VendorDocumentTypeSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  document_type_name: z_string_mandatory('Document Type Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  document_type_code: z_string_optional('Document Type Code', null, {
    trim: true,
    min_length: 0,
    max_length: 40,
    case: 'upper',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorDocumentTypeDTO = z.infer<typeof VendorDocumentTypeSchema>;

export const VendorDocumentTypeQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_document_type_ids: multi_select_optional('VendorDocumentType'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorDocumentTypeQueryDTO = z.infer<
  typeof VendorDocumentTypeQuerySchema
>;

export const VendorDocumentTypeCacheSchema = z.object({
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorDocumentTypeCacheDTO = z.infer<
  typeof VendorDocumentTypeCacheSchema
>;

// VendorExpenseType Schemas
export const VendorExpenseTypeSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  expense_type_name: z_string_mandatory('Expense Type Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  expense_type_code: z_string_optional('Expense Type Code', null, {
    trim: true,
    min_length: 0,
    max_length: 40,
    case: 'upper',
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorExpenseTypeDTO = z.infer<typeof VendorExpenseTypeSchema>;

export const VendorExpenseTypeQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_expense_type_ids: multi_select_optional('VendorExpenseType'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorExpenseTypeQueryDTO = z.infer<
  typeof VendorExpenseTypeQuerySchema
>;

export const VendorExpenseTypeCacheSchema = z.object({
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorExpenseTypeCacheDTO = z.infer<
  typeof VendorExpenseTypeCacheSchema
>;

// Vendor Module Schemas

// Vendor Schemas
export const VendorSchema = z.object({
  // Primary Field

  // File Inline

  // File Inline - Vendor Logo (vendor_logo)
  vendor_logo_file_type: z_enum_optional(
    'File Type',
    FileType,
    FileType.NoFile,
  ),
  vendor_logo_url: z_string_optional('File URL', '', { max_length: 300 }),
  vendor_logo_key: z_string_optional('File Key', '', { max_length: 300 }),
  vendor_logo_name: z_string_optional('File Name', '', { max_length: 300 }),
  vendor_logo_description: z_string_optional('File Description', '', {
    max_length: 2000,
  }),
  vendor_logo_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  vendor_logo_metadata: z_json_object_optional('File Metadata', {}),
  vendor_logo_file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),

  // File Inline - Vendor Banner (vendor_banner)
  vendor_banner_file_type: z_enum_optional(
    'File Type',
    FileType,
    FileType.NoFile,
  ),
  vendor_banner_url: z_string_optional('File URL', '', { max_length: 300 }),
  vendor_banner_key: z_string_optional('File Key', '', { max_length: 300 }),
  vendor_banner_name: z_string_optional('File Name', '', { max_length: 300 }),
  vendor_banner_description: z_string_optional('File Description', '', {
    max_length: 2000,
  }),
  vendor_banner_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  vendor_banner_metadata: z_json_object_optional('File Metadata', {}),
  vendor_banner_file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),

  // File Inline - Vendor Certificate (vendor_certificate)
  vendor_certificate_file_type: z_enum_optional(
    'File Type',
    FileType,
    FileType.NoFile,
  ),
  vendor_certificate_url: z_string_optional('File URL', '', {
    max_length: 300,
  }),
  vendor_certificate_key: z_string_optional('File Key', '', {
    max_length: 300,
  }),
  vendor_certificate_name: z_string_optional('File Name', '', {
    max_length: 300,
  }),
  vendor_certificate_description: z_string_optional('File Description', '', {
    max_length: 2000,
  }),
  vendor_certificate_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  vendor_certificate_metadata: z_json_object_optional('File Metadata', {}),
  vendor_certificate_file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),

  // Main Field Details
  vendor_name: z_string_mandatory('Vendor Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  vendor_code: z_string_optional('Vendor Code', '', {
    trim: true,
    min_length: 0,
    max_length: 50,
    case: 'preserve',
  }),
  business_email: z_string_optional('Business Email', null, {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'lower',
  }),
  business_mobile: z_string_optional('Business Mobile', null, {
    trim: true,
    min_length: 0,
    max_length: 30,
    case: 'preserve',
  }),
  credit_limit: z_float_optional('Credit Limit', 0, {
    min_value: 0,
    max_value: 10000000,
    decimal_places: 2,
    rounding: 'round',
  }),
  payment_days: z_int_optional('Payment Days', 0, {
    min_value: 0,
    max_value: 365,
  }),
  is_verified: z_boolean_optional('Is Verified', false),
  vendor_state: z_enum_optional('Vendor State', VendorState, VendorState.Draft),
  notes: z_string_optional('Notes', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'sentence_case',
  }),
  settings: z_json_object_optional('Settings', {}),
  checklist: z_json_array_optional('Checklist', [], { max_items: 100 }),
  keywords: z_string_array_optional(
    'Keywords',
    [],
    { max_items: 30, unique: true },
    { trim: true, min_length: 1, max_length: 50, case: 'lower' },
  ),
  service_distances: z_int_array_optional(
    'Service Distances',
    [],
    { max_items: 20, unique: true },
    { min_value: 0, max_value: 10000 },
  ),
  ratings: z_float_array_optional(
    'Ratings',
    [],
    { max_items: 20 },
    { min_value: 0, max_value: 5, decimal_places: 2, rounding: 'round' },
  ),
  labels: z_enum_array_optional(
    'Labels',
    VendorLabel,
    [],
    { max_items: 3, unique: true },
    {
      allowed_values: [
        VendorLabel.Preferred,
        VendorLabel.Local,
        VendorLabel.International,
      ],
    },
  ),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  vendor_organisation_id: single_select_mandatory('VendorOrganisation'),
  vendor_category_id: single_select_mandatory('VendorCategory'),

  // Relations - Child
  vendor_files: z
    .array(z.lazy(() => VendorFileInputSchema))
    .max(100)
    .optional(),
  vendor_type_ids: multi_select_optional('VendorType').unwrap().optional(),
  vendor_tag_ids: multi_select_optional('VendorTag').unwrap().optional(),
});
export type VendorDTO = z.infer<typeof VendorSchema>;

export const UpdateVendorContactDetailsSchema = z.object({
  // On Fields
  vendor_organisation_id: single_select_mandatory('VendorOrganisation'),
  vendor_id: single_select_mandatory('Vendor'),

  // Update Fields
  business_email: z_string_optional('Business Email', null, {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'lower',
  }),
  business_mobile: z_string_optional('Business Mobile', null, {
    trim: true,
    min_length: 0,
    max_length: 30,
    case: 'preserve',
  }),
});
export type UpdateVendorContactDetailsDTO = z.infer<
  typeof UpdateVendorContactDetailsSchema
>;

export const UpdateVendorCreditLimitSchema = z.object({
  // On Fields
  vendor_organisation_id: single_select_mandatory('VendorOrganisation'),
  vendor_id: single_select_mandatory('Vendor'),

  // Update Fields
  credit_limit: z_float_optional('Credit Limit', 0, {
    min_value: 0,
    max_value: 10000000,
    decimal_places: 2,
    rounding: 'round',
  }),
  payment_days: z_int_optional('Payment Days', 0, {
    min_value: 0,
    max_value: 365,
  }),
});
export type UpdateVendorCreditLimitDTO = z.infer<
  typeof UpdateVendorCreditLimitSchema
>;

export const UpdateVendorCategorySchema = z.object({
  // On Fields
  vendor_id: single_select_mandatory('Vendor'),

  // Update Fields
  vendor_category_id: single_select_mandatory('VendorCategory'),
});
export type UpdateVendorCategoryDTO = z.infer<
  typeof UpdateVendorCategorySchema
>;

export const UpdateVendorStateSchema = z.object({
  // On Fields
  vendor_organisation_id: single_select_mandatory('VendorOrganisation'),
  vendor_id: single_select_mandatory('Vendor'),

  // Update Fields
  vendor_state: z_enum_optional('Vendor State', VendorState, VendorState.Draft),
  status: z_enum_optional('Status', Status, Status.Active),
});
export type UpdateVendorStateDTO = z.infer<typeof UpdateVendorStateSchema>;

export const VendorQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_ids: multi_select_optional('Vendor'),

  // Relations - Parent
  vendor_organisation_ids: multi_select_optional('VendorOrganisation'),
  vendor_category_ids: multi_select_optional('VendorCategory'),

  // Enum Filters
  vendor_state: z_enum_array_optional('Vendor State', VendorState, [], {
    unique: true,
  }),

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  credit_limit_from: z_float_mandatory('Credit Limit From', undefined, {
    min_value: 0,
    max_value: 10000000,
  })
    .nullable()
    .prefault(null),
  credit_limit_to: z_float_mandatory('Credit Limit To', undefined, {
    min_value: 0,
    max_value: 10000000,
  })
    .nullable()
    .prefault(null),
  payment_days_from: z_int_mandatory('Payment Days From', undefined, {
    min_value: 0,
    max_value: 365,
  })
    .nullable()
    .prefault(null),
  payment_days_to: z_int_mandatory('Payment Days To', undefined, {
    min_value: 0,
    max_value: 365,
  })
    .nullable()
    .prefault(null),
});
export type VendorQueryDTO = z.infer<typeof VendorQuerySchema>;

export const VendorCacheSchema = z.object({
  vendor_organisation_id: single_select_mandatory('VendorOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorCacheDTO = z.infer<typeof VendorCacheSchema>;

export const VendorCacheMultipleSchema = z.object({
  vendor_organisation_ids: multi_select_mandatory('VendorOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorCacheMultipleDTO = z.infer<typeof VendorCacheMultipleSchema>;

// VendorFile Schemas
export const VendorFileSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  usage_type: z_string_mandatory('Usage Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),

  // Other Field Details

  // File Details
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

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorFileDTO = z.infer<typeof VendorFileSchema>;

export const VendorFileInputSchema = VendorFileSchema.safeExtend({
  // Primary Field
  vendor_file_id: single_select_mandatory('VendorFile').optional(),
});
export type VendorFileInputDTO = z.infer<typeof VendorFileInputSchema>;

export const VendorFileQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_file_ids: multi_select_optional('VendorFile'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorFileQueryDTO = z.infer<typeof VendorFileQuerySchema>;

// VendorTypeLink Schemas

export const VendorTypeLinkQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_type_link_ids: multi_select_optional('VendorTypeLink'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),
  vendor_type_ids: multi_select_optional('VendorType'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorTypeLinkQueryDTO = z.infer<typeof VendorTypeLinkQuerySchema>;

// VendorTagLink Schemas

export const VendorTagLinkQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_tag_link_ids: multi_select_optional('VendorTagLink'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),
  vendor_tag_ids: multi_select_optional('VendorTag'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorTagLinkQueryDTO = z.infer<typeof VendorTagLinkQuerySchema>;

// VendorHistory Schemas

export const VendorHistoryQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_history_ids: multi_select_optional('VendorHistory'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),

  // Enum Filters
  old_vendor_state: z_enum_array_optional('Old Vendor State', VendorState, [], {
    unique: true,
  }),
  new_vendor_state: z_enum_array_optional('New Vendor State', VendorState, [], {
    unique: true,
  }),

  // Date Filters
  changed_date_time_from: z_date_time_optional(
    'Changed Date Time From',
    null,
    {},
  ),
  changed_date_time_to: z_date_time_optional('Changed Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorHistoryQueryDTO = z.infer<typeof VendorHistoryQuerySchema>;

// VendorContact Schemas
export const VendorContactSchema = z.object({
  // Primary Field

  // File Inline

  // File Inline - Contact Image (contact_image)
  contact_image_file_type: z_enum_optional(
    'File Type',
    FileType,
    FileType.NoFile,
  ),
  contact_image_url: z_string_optional('File URL', '', { max_length: 300 }),
  contact_image_key: z_string_optional('File Key', '', { max_length: 300 }),
  contact_image_name: z_string_optional('File Name', '', { max_length: 300 }),
  contact_image_description: z_string_optional('File Description', '', {
    max_length: 2000,
  }),
  contact_image_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  contact_image_metadata: z_json_object_optional('File Metadata', {}),
  contact_image_file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),

  // Main Field Details
  contact_name: z_string_mandatory('Contact Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  contact_email: z_string_optional('Contact Email', null, {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'lower',
  }),
  contact_mobile: z_string_optional('Contact Mobile', null, {
    trim: true,
    min_length: 0,
    max_length: 30,
    case: 'preserve',
  }),
  role: z_string_optional('Role', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  contact_handle: z_string_optional('Contact Handle', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'camel_case',
  }),
  contact_slug: z_string_optional('Contact Slug', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'snake_case',
  }),
  contact_class: z_string_optional('Contact Class', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'pascal_case',
  }),
  initials: z_string_optional('Initials', '', {
    trim: true,
    min_length: 0,
    max_length: 20,
    case: 'upper',
  }),
  contact_state: z_enum_optional(
    'Contact State',
    ContactState,
    ContactState.Active,
  ),
  is_primary: z_boolean_optional('Is Primary', false),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  vendor_id: single_select_mandatory('Vendor'),

  // Relations - Child
  vendor_contact_files: z
    .array(z.lazy(() => VendorContactFileInputSchema))
    .max(100)
    .optional(),
  vendor_tag_ids: multi_select_optional('VendorTag').unwrap().optional(),
});
export type VendorContactDTO = z.infer<typeof VendorContactSchema>;

export const UpdateVendorContactProfileSchema = z.object({
  // On Fields
  vendor_id: single_select_mandatory('Vendor'),
  vendor_contact_id: single_select_mandatory('VendorContact'),

  // Update Fields
  contact_name: z_string_mandatory('Contact Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  role: z_string_optional('Role', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  contact_email: z_string_optional('Contact Email', null, {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'lower',
  }),
  contact_mobile: z_string_optional('Contact Mobile', null, {
    trim: true,
    min_length: 0,
    max_length: 30,
    case: 'preserve',
  }),
});
export type UpdateVendorContactProfileDTO = z.infer<
  typeof UpdateVendorContactProfileSchema
>;

export const VendorContactQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_contact_ids: multi_select_optional('VendorContact'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),

  // Enum Filters
  contact_state: z_enum_array_optional('Contact State', ContactState, [], {
    unique: true,
  }),

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorContactQueryDTO = z.infer<typeof VendorContactQuerySchema>;

export const VendorContactCacheSchema = z.object({
  vendor_id: single_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorContactCacheDTO = z.infer<typeof VendorContactCacheSchema>;

export const VendorContactCacheMultipleSchema = z.object({
  vendor_ids: multi_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorContactCacheMultipleDTO = z.infer<
  typeof VendorContactCacheMultipleSchema
>;

// VendorContactFile Schemas
export const VendorContactFileSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  usage_type: z_string_mandatory('Usage Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),

  // Other Field Details

  // File Details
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

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorContactFileDTO = z.infer<typeof VendorContactFileSchema>;

export const VendorContactFileInputSchema = VendorContactFileSchema.safeExtend({
  // Primary Field
  vendor_contact_file_id:
    single_select_mandatory('VendorContactFile').optional(),
});
export type VendorContactFileInputDTO = z.infer<
  typeof VendorContactFileInputSchema
>;

export const VendorContactFileQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_contact_file_ids: multi_select_optional('VendorContactFile'),

  // Relations - Parent
  vendor_contact_ids: multi_select_optional('VendorContact'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorContactFileQueryDTO = z.infer<
  typeof VendorContactFileQuerySchema
>;

// VendorContactTagLink Schemas

export const VendorContactTagLinkQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_contact_tag_link_ids: multi_select_optional('VendorContactTagLink'),

  // Relations - Parent
  vendor_contact_ids: multi_select_optional('VendorContact'),
  vendor_tag_ids: multi_select_optional('VendorTag'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorContactTagLinkQueryDTO = z.infer<
  typeof VendorContactTagLinkQuerySchema
>;

// VendorContactHistory Schemas

export const VendorContactHistoryQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_contact_history_ids: multi_select_optional('VendorContactHistory'),

  // Relations - Parent
  vendor_contact_ids: multi_select_optional('VendorContact'),

  // Enum Filters
  old_contact_state: z_enum_array_optional(
    'Old Contact State',
    ContactState,
    [],
    { unique: true },
  ),
  new_contact_state: z_enum_array_optional(
    'New Contact State',
    ContactState,
    [],
    { unique: true },
  ),

  // Date Filters
  changed_date_time_from: z_date_time_optional(
    'Changed Date Time From',
    null,
    {},
  ),
  changed_date_time_to: z_date_time_optional('Changed Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorContactHistoryQueryDTO = z.infer<
  typeof VendorContactHistoryQuerySchema
>;

// VendorContactNote Schemas
export const VendorContactNoteSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  note_title: z_string_mandatory('Note Title', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  note_text: z_string_optional('Note Text', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'sentence_case',
  }),
  follow_up_date: z_date_optional('Follow Up Date', null, {}),
  call_time: z_time_optional('Call Time', null, {}),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  vendor_contact_id: single_select_mandatory('VendorContact'),

  // Relations - Child
});
export type VendorContactNoteDTO = z.infer<typeof VendorContactNoteSchema>;

export const VendorContactNoteQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_contact_note_ids: multi_select_optional('VendorContactNote'),

  // Relations - Parent
  vendor_contact_ids: multi_select_optional('VendorContact'),

  // Enum Filters

  // Date Filters
  follow_up_date_from: z_date_optional('Follow Up Date From', null, {}),
  follow_up_date_to: z_date_optional('Follow Up Date To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorContactNoteQueryDTO = z.infer<
  typeof VendorContactNoteQuerySchema
>;

export const VendorContactNoteCacheSchema = z.object({
  vendor_contact_id: single_select_mandatory('VendorContact'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorContactNoteCacheDTO = z.infer<
  typeof VendorContactNoteCacheSchema
>;

export const VendorContactNoteCacheMultipleSchema = z.object({
  vendor_contact_ids: multi_select_mandatory('VendorContact'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorContactNoteCacheMultipleDTO = z.infer<
  typeof VendorContactNoteCacheMultipleSchema
>;

// VendorAddress Schemas
export const VendorAddressSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  address_label: z_string_mandatory('Address Label', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  address_text: z_string_mandatory('Address Text', '', {
    trim: true,
    min_length: 1,
    max_length: 500,
    case: 'preserve',
  }),
  latitude: z_float_optional('Latitude', 0, {
    min_value: -90,
    max_value: 90,
    decimal_places: 6,
    rounding: 'round',
  }),
  longitude: z_float_optional('Longitude', 0, {
    min_value: -180,
    max_value: 180,
    decimal_places: 6,
    rounding: 'round',
  }),
  is_default: z_boolean_optional('Is Default', false),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  vendor_id: single_select_mandatory('Vendor'),
  vendor_contact_id: single_select_optional('VendorContact', null),

  // Relations - Child
});
export type VendorAddressDTO = z.infer<typeof VendorAddressSchema>;

export const UpdateVendorAddressContactSchema = z.object({
  // On Fields
  vendor_id: single_select_mandatory('Vendor'),
  vendor_address_id: single_select_mandatory('VendorAddress'),

  // Update Fields
  vendor_contact_id: single_select_optional('VendorContact', null),
});
export type UpdateVendorAddressContactDTO = z.infer<
  typeof UpdateVendorAddressContactSchema
>;

export const VendorAddressQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_address_ids: multi_select_optional('VendorAddress'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),
  vendor_contact_ids: multi_select_optional('VendorContact'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorAddressQueryDTO = z.infer<typeof VendorAddressQuerySchema>;

export const VendorAddressCacheSchema = z.object({
  vendor_id: single_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorAddressCacheDTO = z.infer<typeof VendorAddressCacheSchema>;

export const VendorAddressCacheMultipleSchema = z.object({
  vendor_ids: multi_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorAddressCacheMultipleDTO = z.infer<
  typeof VendorAddressCacheMultipleSchema
>;

// VendorBankAccount Schemas
export const VendorBankAccountSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  bank_name: z_string_mandatory('Bank Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  account_number: z_string_mandatory('Account Number', '', {
    trim: true,
    min_length: 1,
    max_length: 50,
    case: 'preserve',
  }),
  ifsc_code: z_string_optional('Ifsc Code', '', {
    trim: true,
    min_length: 0,
    max_length: 20,
    case: 'upper',
  }),
  is_primary: z_boolean_optional('Is Primary', false),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  vendor_id: single_select_mandatory('Vendor'),

  // Relations - Child
});
export type VendorBankAccountDTO = z.infer<typeof VendorBankAccountSchema>;

export const VendorBankAccountQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_bank_account_ids: multi_select_optional('VendorBankAccount'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorBankAccountQueryDTO = z.infer<
  typeof VendorBankAccountQuerySchema
>;

export const VendorBankAccountCacheSchema = z.object({
  vendor_id: single_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorBankAccountCacheDTO = z.infer<
  typeof VendorBankAccountCacheSchema
>;

export const VendorBankAccountCacheMultipleSchema = z.object({
  vendor_ids: multi_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorBankAccountCacheMultipleDTO = z.infer<
  typeof VendorBankAccountCacheMultipleSchema
>;

// VendorDocument Schemas
export const VendorDocumentSchema = z.object({
  // Primary Field

  // File Inline

  // File Inline - Document Cover (document_cover)
  document_cover_file_type: z_enum_optional(
    'File Type',
    FileType,
    FileType.NoFile,
  ),
  document_cover_url: z_string_optional('File URL', '', { max_length: 300 }),
  document_cover_key: z_string_optional('File Key', '', { max_length: 300 }),
  document_cover_name: z_string_optional('File Name', '', { max_length: 300 }),
  document_cover_description: z_string_optional('File Description', '', {
    max_length: 2000,
  }),
  document_cover_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  document_cover_metadata: z_json_object_optional('File Metadata', {}),
  document_cover_file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),

  // Main Field Details
  document_name: z_string_mandatory('Document Name', '', {
    trim: true,
    min_length: 1,
    max_length: 150,
    case: 'preserve',
  }),
  document_number: z_string_optional('Document Number', null, {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'preserve',
  }),
  issue_date: z_date_optional('Issue Date', null, {}),
  expiry_date: z_date_optional('Expiry Date', null, {}),
  document_state: z_enum_optional(
    'Document State',
    DocumentState,
    DocumentState.Draft,
  ),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  vendor_id: single_select_mandatory('Vendor'),
  vendor_document_type_id: single_select_mandatory('VendorDocumentType'),
  vendor_contact_id_created_by: single_select_optional('VendorContact', null),
  vendor_contact_id_reviewed_by: single_select_optional('VendorContact', null),

  // Relations - Child
  vendor_document_files: z
    .array(z.lazy(() => VendorDocumentFileInputSchema))
    .max(100)
    .optional(),
});
export type VendorDocumentDTO = z.infer<typeof VendorDocumentSchema>;

export const UpdateVendorDocumentReviewSchema = z.object({
  // On Fields
  vendor_id: single_select_mandatory('Vendor'),
  vendor_document_id: single_select_mandatory('VendorDocument'),

  // Update Fields
  document_state: z_enum_optional(
    'Document State',
    DocumentState,
    DocumentState.Draft,
  ),
  vendor_contact_id_reviewed_by: single_select_optional('VendorContact', null),
});
export type UpdateVendorDocumentReviewDTO = z.infer<
  typeof UpdateVendorDocumentReviewSchema
>;

export const VendorDocumentQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_document_ids: multi_select_optional('VendorDocument'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),
  vendor_document_type_ids: multi_select_optional('VendorDocumentType'),
  vendor_contact_id_created_bys: multi_select_optional('VendorContact'),
  vendor_contact_id_reviewed_bys: multi_select_optional('VendorContact'),

  // Enum Filters
  document_state: z_enum_array_optional('Document State', DocumentState, [], {
    unique: true,
  }),

  // Date Filters
  issue_date_from: z_date_optional('Issue Date From', null, {}),
  issue_date_to: z_date_optional('Issue Date To', null, {}),
  expiry_date_from: z_date_optional('Expiry Date From', null, {}),
  expiry_date_to: z_date_optional('Expiry Date To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorDocumentQueryDTO = z.infer<typeof VendorDocumentQuerySchema>;

export const VendorDocumentCacheSchema = z.object({
  vendor_id: single_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorDocumentCacheDTO = z.infer<typeof VendorDocumentCacheSchema>;

export const VendorDocumentCacheMultipleSchema = z.object({
  vendor_ids: multi_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorDocumentCacheMultipleDTO = z.infer<
  typeof VendorDocumentCacheMultipleSchema
>;

// VendorDocumentFile Schemas
export const VendorDocumentFileSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  usage_type: z_string_mandatory('Usage Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),

  // Other Field Details

  // File Details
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

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorDocumentFileDTO = z.infer<typeof VendorDocumentFileSchema>;

export const VendorDocumentFileInputSchema =
  VendorDocumentFileSchema.safeExtend({
    // Primary Field
    vendor_document_file_id:
      single_select_mandatory('VendorDocumentFile').optional(),
  });
export type VendorDocumentFileInputDTO = z.infer<
  typeof VendorDocumentFileInputSchema
>;

export const VendorDocumentFileQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_document_file_ids: multi_select_optional('VendorDocumentFile'),

  // Relations - Parent
  vendor_document_ids: multi_select_optional('VendorDocument'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorDocumentFileQueryDTO = z.infer<
  typeof VendorDocumentFileQuerySchema
>;

// VendorDocumentHistory Schemas

export const VendorDocumentHistoryQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_document_history_ids: multi_select_optional('VendorDocumentHistory'),

  // Relations - Parent
  vendor_document_ids: multi_select_optional('VendorDocument'),

  // Enum Filters
  old_document_state: z_enum_array_optional(
    'Old Document State',
    DocumentState,
    [],
    { unique: true },
  ),
  new_document_state: z_enum_array_optional(
    'New Document State',
    DocumentState,
    [],
    { unique: true },
  ),

  // Date Filters
  changed_date_time_from: z_date_time_optional(
    'Changed Date Time From',
    null,
    {},
  ),
  changed_date_time_to: z_date_time_optional('Changed Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorDocumentHistoryQueryDTO = z.infer<
  typeof VendorDocumentHistoryQuerySchema
>;

// VendorExpense Schemas
export const VendorExpenseSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  expense_description: z_string_mandatory('Expense Description', '', {
    trim: true,
    min_length: 1,
    max_length: 200,
    case: 'preserve',
  }),
  expense_amount: z_float_optional('Expense Amount', 0, {
    min_value: 0,
    max_value: 1000000,
    decimal_places: 2,
    rounding: 'round',
  }),
  expense_date: z_date_optional('Expense Date', null, {}),
  expense_state: z_enum_optional(
    'Expense State',
    ExpenseState,
    ExpenseState.Draft,
  ),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  vendor_id: single_select_mandatory('Vendor'),
  vendor_expense_type_id: single_select_optional('VendorExpenseType', null),

  // Relations - Child
  vendor_expense_files: z
    .array(z.lazy(() => VendorExpenseFileInputSchema))
    .max(100)
    .optional(),
});
export type VendorExpenseDTO = z.infer<typeof VendorExpenseSchema>;

export const UpdateVendorExpenseDetailsSchema = z.object({
  // On Fields
  vendor_id: single_select_mandatory('Vendor'),
  vendor_expense_id: single_select_mandatory('VendorExpense'),

  // Update Fields
  expense_description: z_string_mandatory('Expense Description', '', {
    trim: true,
    min_length: 1,
    max_length: 200,
    case: 'preserve',
  }),
  expense_amount: z_float_optional('Expense Amount', 0, {
    min_value: 0,
    max_value: 1000000,
    decimal_places: 2,
    rounding: 'round',
  }),
  expense_state: z_enum_optional(
    'Expense State',
    ExpenseState,
    ExpenseState.Draft,
  ),
  vendor_expense_type_id: single_select_optional('VendorExpenseType', null),
});
export type UpdateVendorExpenseDetailsDTO = z.infer<
  typeof UpdateVendorExpenseDetailsSchema
>;

export const VendorExpenseQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_expense_ids: multi_select_optional('VendorExpense'),

  // Relations - Parent
  vendor_ids: multi_select_optional('Vendor'),
  vendor_expense_type_ids: multi_select_optional('VendorExpenseType'),

  // Enum Filters
  expense_state: z_enum_array_optional('Expense State', ExpenseState, [], {
    unique: true,
  }),

  // Date Filters
  expense_date_from: z_date_optional('Expense Date From', null, {}),
  expense_date_to: z_date_optional('Expense Date To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  expense_amount_from: z_float_mandatory('Expense Amount From', undefined, {
    min_value: 0,
    max_value: 1000000,
  })
    .nullable()
    .prefault(null),
  expense_amount_to: z_float_mandatory('Expense Amount To', undefined, {
    min_value: 0,
    max_value: 1000000,
  })
    .nullable()
    .prefault(null),
});
export type VendorExpenseQueryDTO = z.infer<typeof VendorExpenseQuerySchema>;

export const VendorExpenseCacheSchema = z.object({
  vendor_id: single_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorExpenseCacheDTO = z.infer<typeof VendorExpenseCacheSchema>;

export const VendorExpenseCacheMultipleSchema = z.object({
  vendor_ids: multi_select_mandatory('Vendor'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type VendorExpenseCacheMultipleDTO = z.infer<
  typeof VendorExpenseCacheMultipleSchema
>;

// VendorExpenseFile Schemas
export const VendorExpenseFileSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  usage_type: z_string_mandatory('Usage Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),

  // Other Field Details

  // File Details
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

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type VendorExpenseFileDTO = z.infer<typeof VendorExpenseFileSchema>;

export const VendorExpenseFileInputSchema = VendorExpenseFileSchema.safeExtend({
  // Primary Field
  vendor_expense_file_id:
    single_select_mandatory('VendorExpenseFile').optional(),
});
export type VendorExpenseFileInputDTO = z.infer<
  typeof VendorExpenseFileInputSchema
>;

export const VendorExpenseFileQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_expense_file_ids: multi_select_optional('VendorExpenseFile'),

  // Relations - Parent
  vendor_expense_ids: multi_select_optional('VendorExpense'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorExpenseFileQueryDTO = z.infer<
  typeof VendorExpenseFileQuerySchema
>;

// VendorExpenseHistory Schemas

export const VendorExpenseHistoryQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  vendor_expense_history_ids: multi_select_optional('VendorExpenseHistory'),

  // Relations - Parent
  vendor_expense_ids: multi_select_optional('VendorExpense'),

  // Enum Filters
  old_expense_state: z_enum_array_optional(
    'Old Expense State',
    ExpenseState,
    [],
    { unique: true },
  ),
  new_expense_state: z_enum_array_optional(
    'New Expense State',
    ExpenseState,
    [],
    { unique: true },
  ),

  // Date Filters
  changed_date_time_from: z_date_time_optional(
    'Changed Date Time From',
    null,
    {},
  ),
  changed_date_time_to: z_date_time_optional('Changed Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type VendorExpenseHistoryQueryDTO = z.infer<
  typeof VendorExpenseHistoryQuerySchema
>;

// EmployeeOrganisation Schemas
export const EmployeeOrganisationSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  organisation_name: z_string_mandatory('Organisation Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  organisation_code: z_string_mandatory('Organisation Code', '', {
    trim: true,
    min_length: 1,
    max_length: 30,
    case: 'upper',
  }),

  // Other Field Details
  organisation_email: z_string_optional('Organisation Email', '', {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'lower',
  }),
  time_zone_identifier: z_string_mandatory('Time Zone Identifier', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),
  organisation_settings: z_json_object_optional('Organisation Settings', {}),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type EmployeeOrganisationDTO = z.infer<
  typeof EmployeeOrganisationSchema
>;

export const UpdateEmployeeOrganisationSettingsSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),

  // Update Fields
  organisation_settings: z_json_object_optional('Organisation Settings', {}),
});
export type UpdateEmployeeOrganisationSettingsDTO = z.infer<
  typeof UpdateEmployeeOrganisationSettingsSchema
>;

export const EmployeeOrganisationQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_organisation_ids: multi_select_optional('EmployeeOrganisation'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeOrganisationQueryDTO = z.infer<
  typeof EmployeeOrganisationQuerySchema
>;

export const EmployeeOrganisationCacheSchema = z.object({
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeOrganisationCacheDTO = z.infer<
  typeof EmployeeOrganisationCacheSchema
>;

// EmployeeDepartment Schemas
export const EmployeeDepartmentSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  department_name: z_string_mandatory('Department Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  department_code: z_string_mandatory('Department Code', '', {
    trim: true,
    min_length: 1,
    max_length: 30,
    case: 'upper',
  }),

  // Other Field Details
  description: z_string_optional('Description', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'sentence_case',
  }),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),

  // Relations - Child
});
export type EmployeeDepartmentDTO = z.infer<typeof EmployeeDepartmentSchema>;

export const EmployeeDepartmentQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_department_ids: multi_select_optional('EmployeeDepartment'),

  // Relations - Parent
  employee_organisation_ids: multi_select_optional('EmployeeOrganisation'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeDepartmentQueryDTO = z.infer<
  typeof EmployeeDepartmentQuerySchema
>;

export const EmployeeDepartmentCacheSchema = z.object({
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeDepartmentCacheDTO = z.infer<
  typeof EmployeeDepartmentCacheSchema
>;

export const EmployeeDepartmentCacheMultipleSchema = z.object({
  employee_organisation_ids: multi_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeDepartmentCacheMultipleDTO = z.infer<
  typeof EmployeeDepartmentCacheMultipleSchema
>;

// EmployeeDesignation Schemas
export const EmployeeDesignationSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  designation_name: z_string_mandatory('Designation Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  designation_code: z_string_mandatory('Designation Code', '', {
    trim: true,
    min_length: 1,
    max_length: 30,
    case: 'upper',
  }),
  grade_level: z_int_optional('Grade Level', 0, {
    min_value: 0,
    max_value: 30,
    coerce: true,
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_department_id: single_select_mandatory('EmployeeDepartment'),

  // Relations - Child
});
export type EmployeeDesignationDTO = z.infer<typeof EmployeeDesignationSchema>;

export const EmployeeDesignationQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_designation_ids: multi_select_optional('EmployeeDesignation'),

  // Relations - Parent
  employee_department_ids: multi_select_optional('EmployeeDepartment'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  grade_level_from: z_int_mandatory('Grade Level From', undefined, {
    min_value: 0,
    max_value: 30,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  grade_level_to: z_int_mandatory('Grade Level To', undefined, {
    min_value: 0,
    max_value: 30,
    coerce: true,
  })
    .nullable()
    .prefault(null),
});
export type EmployeeDesignationQueryDTO = z.infer<
  typeof EmployeeDesignationQuerySchema
>;

export const EmployeeDesignationCacheSchema = z.object({
  employee_department_id: single_select_mandatory('EmployeeDepartment'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeDesignationCacheDTO = z.infer<
  typeof EmployeeDesignationCacheSchema
>;

export const EmployeeDesignationCacheMultipleSchema = z.object({
  employee_department_ids: multi_select_mandatory('EmployeeDepartment'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeDesignationCacheMultipleDTO = z.infer<
  typeof EmployeeDesignationCacheMultipleSchema
>;

// EmployeeSkill Schemas
export const EmployeeSkillSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  skill_name: z_string_mandatory('Skill Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  skill_code: z_string_optional('Skill Code', '', {
    trim: true,
    min_length: 0,
    max_length: 50,
    case: 'upper',
  }),

  // Other Field Details
  description: z_string_optional('Description', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'sentence_case',
  }),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type EmployeeSkillDTO = z.infer<typeof EmployeeSkillSchema>;

export const EmployeeSkillQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_skill_ids: multi_select_optional('EmployeeSkill'),

  // Relations - Parent

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeSkillQueryDTO = z.infer<typeof EmployeeSkillQuerySchema>;

export const EmployeeSkillCacheSchema = z.object({
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeSkillCacheDTO = z.infer<typeof EmployeeSkillCacheSchema>;

// EmployeeShift Schemas
export const EmployeeShiftSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  shift_name: z_string_mandatory('Shift Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  shift_code: z_string_mandatory('Shift Code', '', {
    trim: true,
    min_length: 1,
    max_length: 30,
    case: 'upper',
  }),
  crosses_midnight: z_boolean_optional('Crosses Midnight', false),
  grace_minutes: z_int_optional('Grace Minutes', 0, {
    min_value: 0,
    max_value: 120,
    coerce: true,
  }),

  // Other Field Details
  start_time: z_time_mandatory('Start Time', undefined, {
    min_time: '00:00:00',
    max_time: '23:59:59',
  }),
  end_time: z_time_mandatory('End Time', undefined, {
    min_time: '00:00:00',
    max_time: '23:59:59',
  }),
  working_days: z_enum_array_optional(
    'Working Days',
    EmployeeWeekDay,
    [],
    { min_items: 0, max_items: 7, unique: true },
    {
      allowed_values: [
        EmployeeWeekDay.Monday,
        EmployeeWeekDay.Tuesday,
        EmployeeWeekDay.Wednesday,
        EmployeeWeekDay.Thursday,
        EmployeeWeekDay.Friday,
        EmployeeWeekDay.Saturday,
        EmployeeWeekDay.Sunday,
      ],
    },
  ),
  reminder_minutes: z_int_array_optional(
    'Reminder Minutes',
    [],
    { min_items: 0, max_items: 10, unique: true },
    { min_value: 0, max_value: 1440, coerce: true },
  ),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),

  // Relations - Child
});
export type EmployeeShiftDTO = z.infer<typeof EmployeeShiftSchema>;

export const EmployeeShiftQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_shift_ids: multi_select_optional('EmployeeShift'),

  // Relations - Parent
  employee_organisation_ids: multi_select_optional('EmployeeOrganisation'),

  // Enum Filters

  // Date Filters
  start_time_from: z_time_optional('Start Time From', null, {
    min_time: '00:00:00',
    max_time: '23:59:59',
  }),
  start_time_to: z_time_optional('Start Time To', null, {
    min_time: '00:00:00',
    max_time: '23:59:59',
  }),
  end_time_from: z_time_optional('End Time From', null, {
    min_time: '00:00:00',
    max_time: '23:59:59',
  }),
  end_time_to: z_time_optional('End Time To', null, {
    min_time: '00:00:00',
    max_time: '23:59:59',
  }),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  grace_minutes_from: z_int_mandatory('Grace Minutes From', undefined, {
    min_value: 0,
    max_value: 120,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  grace_minutes_to: z_int_mandatory('Grace Minutes To', undefined, {
    min_value: 0,
    max_value: 120,
    coerce: true,
  })
    .nullable()
    .prefault(null),
});
export type EmployeeShiftQueryDTO = z.infer<typeof EmployeeShiftQuerySchema>;

export const EmployeeShiftCacheSchema = z.object({
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeShiftCacheDTO = z.infer<typeof EmployeeShiftCacheSchema>;

export const EmployeeShiftCacheMultipleSchema = z.object({
  employee_organisation_ids: multi_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeShiftCacheMultipleDTO = z.infer<
  typeof EmployeeShiftCacheMultipleSchema
>;

// Employee Schemas
export const EmployeeSchema = z.object({
  // Primary Field

  // File Inline

  // File Inline - Profile Image (employee_profile_image)
  employee_profile_image_file_type: z_enum_optional(
    'File Type',
    FileType,
    FileType.NoFile,
  ),
  employee_profile_image_url: z_string_optional('File URL', '', {
    max_length: 300,
  }),
  employee_profile_image_key: z_string_optional('File Key', '', {
    max_length: 300,
  }),
  employee_profile_image_name: z_string_optional('File Name', '', {
    max_length: 300,
  }),
  employee_profile_image_description: z_string_optional(
    'File Description',
    '',
    { max_length: 2000 },
  ),
  employee_profile_image_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  employee_profile_image_metadata: z_json_object_optional('File Metadata', {}),
  employee_profile_image_file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),

  // File Inline - Resume (employee_resume)
  employee_resume_file_type: z_enum_optional(
    'File Type',
    FileType,
    FileType.NoFile,
  ),
  employee_resume_url: z_string_optional('File URL', '', { max_length: 300 }),
  employee_resume_key: z_string_optional('File Key', '', { max_length: 300 }),
  employee_resume_name: z_string_optional('File Name', '', { max_length: 300 }),
  employee_resume_description: z_string_optional('File Description', '', {
    max_length: 2000,
  }),
  employee_resume_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  employee_resume_metadata: z_json_object_optional('File Metadata', {}),
  employee_resume_file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),

  // Main Field Details
  employee_name: z_string_mandatory('Employee Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  employee_code: z_string_optional('Employee Code', '', {
    trim: true,
    min_length: 0,
    max_length: 50,
    case: 'upper',
  }),
  employee_email: z_string_optional('Employee Email', null, {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'lower',
  }),
  employee_mobile: z_string_optional('Employee Mobile', null, {
    trim: true,
    min_length: 0,
    max_length: 30,
    case: 'preserve',
  }),
  employee_state: z_enum_optional(
    'Employee State',
    EmployeeState,
    EmployeeState.Draft,
  ),
  employment_type: z_enum_optional(
    'Employment Type',
    EmployeeEmploymentType,
    EmployeeEmploymentType.FullTime,
  ),

  // Other Field Details
  date_of_birth: z_date_optional('Date Of Birth', null, {
    min_date: '1900-01-01',
    max_date: '2100-12-31',
  }),
  joining_date: z_date_mandatory('Joining Date', undefined, {
    min_date: '2000-01-01',
  }),
  leaving_date: z_date_optional('Leaving Date', null, {}),
  experience_years: z_float_optional('Experience Years', 0, {
    min_value: 0,
    max_value: 60,
    coerce: true,
    decimal_places: 2,
    rounding: 'round',
  }),
  biometric_number: z_int_optional('Biometric Number', null, {
    min_value: 0,
    max_value: 2147483647,
    coerce: true,
  }),
  display_handle: z_string_optional('Display Handle', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'camel_case',
  }),
  profile_slug: z_string_optional('Profile Slug', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'snake_case',
  }),
  integration_label: z_string_optional('Integration Label', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'pascal_case',
  }),
  notes: z_string_optional('Notes', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'sentence_case',
  }),
  private_notes: z_string_optional('Private Notes', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),
  keywords: z_string_array_optional(
    'Keywords',
    [],
    { min_items: 0, max_items: 30, unique: true },
    { trim: true, min_length: 1, max_length: 50, case: 'lower' },
  ),
  assessment_scores: z_float_array_optional(
    'Assessment Scores',
    [],
    { min_items: 0, max_items: 20, unique: false },
    {
      min_value: 0,
      max_value: 100,
      coerce: true,
      decimal_places: 2,
      rounding: 'reject',
    },
  ),
  profile_settings: z_json_object_optional('Profile Settings', {}),
  onboarding_checklist: z_json_array_optional('Onboarding Checklist', [], {
    min_items: 0,
    max_items: 100,
  }),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_department_id: single_select_mandatory('EmployeeDepartment'),
  employee_designation_id: single_select_optional('EmployeeDesignation', null),
  employee_shift_id: single_select_optional('EmployeeShift', null),

  // Relations - Child
  employee_files: z
    .array(z.lazy(() => EmployeeFileInputSchema))
    .max(100)
    .optional(),
  employee_skill_ids: multi_select_optional('EmployeeSkill')
    .unwrap()
    .optional(),
});
export type EmployeeDTO = z.infer<typeof EmployeeSchema>;

export const UpdateEmployeeContactDetailsSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_id: single_select_mandatory('Employee'),

  // Update Fields
  employee_email: z_string_optional('Employee Email', null, {
    trim: true,
    min_length: 0,
    max_length: 200,
    case: 'lower',
  }),
  employee_mobile: z_string_optional('Employee Mobile', null, {
    trim: true,
    min_length: 0,
    max_length: 30,
    case: 'preserve',
  }),
});
export type UpdateEmployeeContactDetailsDTO = z.infer<
  typeof UpdateEmployeeContactDetailsSchema
>;

export const UpdateEmployeeProfileSchema = z.object({
  // On Fields
  employee_id: single_select_mandatory('Employee'),

  // Update Fields
  employee_name: z_string_mandatory('Employee Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  notes: z_string_optional('Notes', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'sentence_case',
  }),
  keywords: z_string_array_optional(
    'Keywords',
    [],
    { min_items: 0, max_items: 30, unique: true },
    { trim: true, min_length: 1, max_length: 50, case: 'lower' },
  ),
  profile_settings: z_json_object_optional('Profile Settings', {}),
  onboarding_checklist: z_json_array_optional('Onboarding Checklist', [], {
    min_items: 0,
    max_items: 100,
  }),
});
export type UpdateEmployeeProfileDTO = z.infer<
  typeof UpdateEmployeeProfileSchema
>;

export const UpdateEmployeeDesignationSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_id: single_select_mandatory('Employee'),

  // Update Fields
  employee_designation_id: single_select_optional('EmployeeDesignation', null),
});
export type UpdateEmployeeDesignationDTO = z.infer<
  typeof UpdateEmployeeDesignationSchema
>;

export const UpdateEmployeeShiftSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_id: single_select_mandatory('Employee'),

  // Update Fields
  employee_shift_id: single_select_optional('EmployeeShift', null),
});
export type UpdateEmployeeShiftDTO = z.infer<typeof UpdateEmployeeShiftSchema>;

export const UpdateEmployeeStateSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_id: single_select_mandatory('Employee'),

  // Update Fields
  employee_state: z_enum_optional(
    'Employee State',
    EmployeeState,
    EmployeeState.Draft,
  ),
  status: z_enum_optional('Status', Status, Status.Active),
});
export type UpdateEmployeeStateDTO = z.infer<typeof UpdateEmployeeStateSchema>;

export const UpdateEmployeeAdminReviewSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_id: single_select_mandatory('Employee'),

  // Update Fields
  is_verified: z_boolean_optional('Is Verified', false),
  performance_rating: z_float_optional('Performance Rating', 0, {
    min_value: 0,
    max_value: 5,
    coerce: true,
    decimal_places: 2,
    rounding: 'reject',
  }),
});
export type UpdateEmployeeAdminReviewDTO = z.infer<
  typeof UpdateEmployeeAdminReviewSchema
>;

export const EmployeeQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_ids: multi_select_optional('Employee'),

  // Relations - Parent
  employee_organisation_ids: multi_select_optional('EmployeeOrganisation'),
  employee_department_ids: multi_select_optional('EmployeeDepartment'),
  employee_designation_ids: multi_select_optional('EmployeeDesignation'),
  employee_shift_ids: multi_select_optional('EmployeeShift'),

  // Enum Filters
  employee_state: z_enum_array_optional('Employee State', EmployeeState, [], {
    unique: true,
  }),
  employment_type: z_enum_array_optional(
    'Employment Type',
    EmployeeEmploymentType,
    [],
    { unique: true },
  ),

  // Date Filters
  date_of_birth_from: z_date_optional('Date Of Birth From', null, {
    min_date: '1900-01-01',
    max_date: '2100-12-31',
  }),
  date_of_birth_to: z_date_optional('Date Of Birth To', null, {
    min_date: '1900-01-01',
    max_date: '2100-12-31',
  }),
  joining_date_from: z_date_optional('Joining Date From', null, {
    min_date: '2000-01-01',
  }),
  joining_date_to: z_date_optional('Joining Date To', null, {
    min_date: '2000-01-01',
  }),
  leaving_date_from: z_date_optional('Leaving Date From', null, {}),
  leaving_date_to: z_date_optional('Leaving Date To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  experience_years_from: z_float_mandatory('Experience Years From', undefined, {
    min_value: 0,
    max_value: 60,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  experience_years_to: z_float_mandatory('Experience Years To', undefined, {
    min_value: 0,
    max_value: 60,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  biometric_number_from: z_int_mandatory('Biometric Number From', undefined, {
    min_value: 0,
    max_value: 2147483647,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  biometric_number_to: z_int_mandatory('Biometric Number To', undefined, {
    min_value: 0,
    max_value: 2147483647,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  performance_rating_from: z_float_mandatory(
    'Performance Rating From',
    undefined,
    { min_value: 0, max_value: 5, coerce: true },
  )
    .nullable()
    .prefault(null),
  performance_rating_to: z_float_mandatory('Performance Rating To', undefined, {
    min_value: 0,
    max_value: 5,
    coerce: true,
  })
    .nullable()
    .prefault(null),
});
export type EmployeeQueryDTO = z.infer<typeof EmployeeQuerySchema>;

export const EmployeeCacheSchema = z.object({
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeCacheDTO = z.infer<typeof EmployeeCacheSchema>;

export const EmployeeCacheMultipleSchema = z.object({
  employee_organisation_ids: multi_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeCacheMultipleDTO = z.infer<
  typeof EmployeeCacheMultipleSchema
>;

// EmployeeAddress Schemas
export const EmployeeAddressSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  address_type: z_enum_optional(
    'Address Type',
    EmployeeAddressType,
    EmployeeAddressType.Current,
  ),
  address_line: z_string_mandatory('Address Line', '', {
    trim: true,
    min_length: 1,
    max_length: 500,
    case: 'preserve',
  }),
  city: z_string_mandatory('City', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  state_name: z_string_optional('State Name', '', {
    trim: true,
    min_length: 0,
    max_length: 100,
    case: 'title_case',
  }),
  country_name: z_string_mandatory('Country Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  postal_code: z_string_optional('Postal Code', '', {
    trim: true,
    min_length: 0,
    max_length: 30,
    case: 'preserve',
  }),
  is_primary: z_boolean_optional('Is Primary', false),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_id: single_select_mandatory('Employee'),
  employee_emergency_contact_id: single_select_optional(
    'EmployeeEmergencyContact',
    null,
  ),

  // Relations - Child
});
export type EmployeeAddressDTO = z.infer<typeof EmployeeAddressSchema>;

export const UpdateEmployeeAddressContactSchema = z.object({
  // On Fields
  employee_id: single_select_mandatory('Employee'),
  employee_address_id: single_select_mandatory('EmployeeAddress'),

  // Update Fields
  employee_emergency_contact_id: single_select_optional(
    'EmployeeEmergencyContact',
    null,
  ),
});
export type UpdateEmployeeAddressContactDTO = z.infer<
  typeof UpdateEmployeeAddressContactSchema
>;

export const EmployeeAddressQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_address_ids: multi_select_optional('EmployeeAddress'),

  // Relations - Parent
  employee_ids: multi_select_optional('Employee'),
  employee_emergency_contact_ids: multi_select_optional(
    'EmployeeEmergencyContact',
  ),

  // Enum Filters
  address_type: z_enum_array_optional('Address Type', EmployeeAddressType, [], {
    unique: true,
  }),

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeAddressQueryDTO = z.infer<
  typeof EmployeeAddressQuerySchema
>;

export const EmployeeAddressCacheSchema = z.object({
  employee_id: single_select_mandatory('Employee'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeAddressCacheDTO = z.infer<
  typeof EmployeeAddressCacheSchema
>;

export const EmployeeAddressCacheMultipleSchema = z.object({
  employee_ids: multi_select_mandatory('Employee'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeAddressCacheMultipleDTO = z.infer<
  typeof EmployeeAddressCacheMultipleSchema
>;

// EmployeeEmergencyContact Schemas
export const EmployeeEmergencyContactSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  contact_name: z_string_mandatory('Contact Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  contact_mobile: z_string_mandatory('Contact Mobile', '', {
    trim: true,
    min_length: 1,
    max_length: 30,
    case: 'preserve',
  }),
  relationship: z_string_mandatory('Relationship', '', {
    trim: true,
    min_length: 1,
    max_length: 50,
    case: 'title_case',
  }),
  priority: z_int_optional('Priority', 1, {
    min_value: 1,
    max_value: 10,
    coerce: true,
  }),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_id: single_select_mandatory('Employee'),

  // Relations - Child
});
export type EmployeeEmergencyContactDTO = z.infer<
  typeof EmployeeEmergencyContactSchema
>;

export const UpdateEmployeeEmergencyContactDetailsSchema = z.object({
  // On Fields
  employee_id: single_select_mandatory('Employee'),
  employee_emergency_contact_id: single_select_mandatory(
    'EmployeeEmergencyContact',
  ),

  // Update Fields
  contact_name: z_string_mandatory('Contact Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  contact_mobile: z_string_mandatory('Contact Mobile', '', {
    trim: true,
    min_length: 1,
    max_length: 30,
    case: 'preserve',
  }),
  relationship: z_string_mandatory('Relationship', '', {
    trim: true,
    min_length: 1,
    max_length: 50,
    case: 'title_case',
  }),
  priority: z_int_optional('Priority', 1, {
    min_value: 1,
    max_value: 10,
    coerce: true,
  }),
});
export type UpdateEmployeeEmergencyContactDetailsDTO = z.infer<
  typeof UpdateEmployeeEmergencyContactDetailsSchema
>;

export const EmployeeEmergencyContactQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_emergency_contact_ids: multi_select_optional(
    'EmployeeEmergencyContact',
  ),

  // Relations - Parent
  employee_ids: multi_select_optional('Employee'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  priority_from: z_int_mandatory('Priority From', undefined, {
    min_value: 1,
    max_value: 10,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  priority_to: z_int_mandatory('Priority To', undefined, {
    min_value: 1,
    max_value: 10,
    coerce: true,
  })
    .nullable()
    .prefault(null),
});
export type EmployeeEmergencyContactQueryDTO = z.infer<
  typeof EmployeeEmergencyContactQuerySchema
>;

export const EmployeeEmergencyContactCacheSchema = z.object({
  employee_id: single_select_mandatory('Employee'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeEmergencyContactCacheDTO = z.infer<
  typeof EmployeeEmergencyContactCacheSchema
>;

export const EmployeeEmergencyContactCacheMultipleSchema = z.object({
  employee_ids: multi_select_mandatory('Employee'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeEmergencyContactCacheMultipleDTO = z.infer<
  typeof EmployeeEmergencyContactCacheMultipleSchema
>;

// EmployeeFile Schemas
export const EmployeeFileSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  document_type: z_enum_optional(
    'Document Type',
    EmployeeDocumentType,
    EmployeeDocumentType.Other,
  ),

  // Other Field Details
  expiry_date: z_date_optional('Expiry Date', null, {}),

  // File Details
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

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type EmployeeFileDTO = z.infer<typeof EmployeeFileSchema>;

export const EmployeeFileInputSchema = EmployeeFileSchema.safeExtend({
  // Primary Field
  employee_file_id: single_select_mandatory('EmployeeFile').optional(),
});
export type EmployeeFileInputDTO = z.infer<typeof EmployeeFileInputSchema>;

export const EmployeeFileQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_file_ids: multi_select_optional('EmployeeFile'),

  // Relations - Parent
  employee_ids: multi_select_optional('Employee'),

  // Enum Filters
  document_type: z_enum_array_optional(
    'Document Type',
    EmployeeDocumentType,
    [],
    { unique: true },
  ),

  // Date Filters
  expiry_date_from: z_date_optional('Expiry Date From', null, {}),
  expiry_date_to: z_date_optional('Expiry Date To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeFileQueryDTO = z.infer<typeof EmployeeFileQuerySchema>;

// EmployeeSkillLink Schemas

export const EmployeeSkillLinkQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_skill_link_ids: multi_select_optional('EmployeeSkillLink'),

  // Relations - Parent
  employee_ids: multi_select_optional('Employee'),
  employee_skill_ids: multi_select_optional('EmployeeSkill'),

  // Enum Filters

  // Date Filters
  acquired_date_from: z_date_optional('Acquired Date From', null, {}),
  acquired_date_to: z_date_optional('Acquired Date To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  proficiency_rating_from: z_float_mandatory(
    'Proficiency Rating From',
    undefined,
    { min_value: 0, max_value: 5, coerce: true },
  )
    .nullable()
    .prefault(null),
  proficiency_rating_to: z_float_mandatory('Proficiency Rating To', undefined, {
    min_value: 0,
    max_value: 5,
    coerce: true,
  })
    .nullable()
    .prefault(null),
});
export type EmployeeSkillLinkQueryDTO = z.infer<
  typeof EmployeeSkillLinkQuerySchema
>;

// EmployeeHistory Schemas

export const EmployeeHistoryQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_history_ids: multi_select_optional('EmployeeHistory'),

  // Relations - Parent
  employee_ids: multi_select_optional('Employee'),

  // Enum Filters
  old_employee_state: z_enum_array_optional(
    'Old Employee State',
    EmployeeState,
    [],
    { unique: true },
  ),
  new_employee_state: z_enum_array_optional(
    'New Employee State',
    EmployeeState,
    [],
    { unique: true },
  ),

  // Date Filters
  changed_date_time_from: z_date_time_optional(
    'Changed Date Time From',
    null,
    {},
  ),
  changed_date_time_to: z_date_time_optional('Changed Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeHistoryQueryDTO = z.infer<
  typeof EmployeeHistoryQuerySchema
>;

// EmployeeTask Schemas
export const EmployeeTaskSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  task_title: z_string_mandatory('Task Title', '', {
    trim: true,
    min_length: 1,
    max_length: 200,
    case: 'preserve',
  }),
  task_code: z_string_optional('Task Code', '', {
    trim: true,
    min_length: 0,
    max_length: 50,
    case: 'upper',
  }),
  task_state: z_enum_optional(
    'Task State',
    EmployeeTaskState,
    EmployeeTaskState.Pending,
  ),
  task_priority: z_enum_optional(
    'Task Priority',
    EmployeeTaskPriority,
    EmployeeTaskPriority.Normal,
  ),
  estimated_hours: z_float_optional('Estimated Hours', 0, {
    min_value: 0,
    max_value: 10000,
    coerce: true,
    decimal_places: 2,
    rounding: 'round',
  }),
  progress_percent: z_int_optional('Progress Percent', 0, {
    min_value: 0,
    max_value: 100,
    coerce: true,
  }),
  effort_points: z_int_optional('Effort Points', 0, {
    min_value: 0,
    max_value: 1000,
    coerce: true,
  }),
  is_billable: z_boolean_optional('Is Billable', false),

  // Other Field Details
  description: z_string_optional('Description', '', {
    trim: true,
    min_length: 0,
    max_length: 2000,
    case: 'sentence_case',
  }),
  start_date_time: z_date_time_optional('Start Date Time', null, {}),
  due_date_time: z_date_time_optional('Due Date Time', null, {
    min_date_time: '2000-01-01T00:00:00Z',
    max_date_time: '2100-12-31T23:59:59Z',
  }),
  completed_date_time: z_date_time_optional('Completed Date Time', null, {}),
  labels: z_enum_array_optional(
    'Labels',
    EmployeeTaskLabel,
    [],
    { min_items: 0, max_items: 3, unique: true },
    {
      allowed_values: [
        EmployeeTaskLabel.Internal,
        EmployeeTaskLabel.Client,
        EmployeeTaskLabel.Urgent,
      ],
    },
  ),
  acceptance_criteria: z_json_array_optional('Acceptance Criteria', [], {
    min_items: 0,
    max_items: 100,
  }),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_id_created_by: single_select_mandatory('Employee'),
  employee_id_assigned_to: single_select_optional('Employee', null),
  employee_id_reviewed_by: single_select_optional('Employee', null),

  // Relations - Child
  employee_task_files: z
    .array(z.lazy(() => EmployeeTaskFileInputSchema))
    .max(100)
    .optional(),
});
export type EmployeeTaskDTO = z.infer<typeof EmployeeTaskSchema>;

export const UpdateEmployeeTaskProgressSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_task_id: single_select_mandatory('EmployeeTask'),

  // Update Fields
  task_state: z_enum_optional(
    'Task State',
    EmployeeTaskState,
    EmployeeTaskState.Pending,
  ),
  progress_percent: z_int_optional('Progress Percent', 0, {
    min_value: 0,
    max_value: 100,
    coerce: true,
  }),
  completed_date_time: z_date_time_optional('Completed Date Time', null, {}),
});
export type UpdateEmployeeTaskProgressDTO = z.infer<
  typeof UpdateEmployeeTaskProgressSchema
>;

export const UpdateEmployeeTaskAssignmentSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_task_id: single_select_mandatory('EmployeeTask'),

  // Update Fields
  employee_id_assigned_to: single_select_optional('Employee', null),
  employee_id_reviewed_by: single_select_optional('Employee', null),
});
export type UpdateEmployeeTaskAssignmentDTO = z.infer<
  typeof UpdateEmployeeTaskAssignmentSchema
>;

export const UpdateEmployeeTaskScheduleSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_task_id: single_select_mandatory('EmployeeTask'),

  // Update Fields
  start_date_time: z_date_time_optional('Start Date Time', null, {}),
  due_date_time: z_date_time_optional('Due Date Time', null, {
    min_date_time: '2000-01-01T00:00:00Z',
    max_date_time: '2100-12-31T23:59:59Z',
  }),
  estimated_hours: z_float_optional('Estimated Hours', 0, {
    min_value: 0,
    max_value: 10000,
    coerce: true,
    decimal_places: 2,
    rounding: 'round',
  }),
});
export type UpdateEmployeeTaskScheduleDTO = z.infer<
  typeof UpdateEmployeeTaskScheduleSchema
>;

export const EmployeeTaskQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_task_ids: multi_select_optional('EmployeeTask'),

  // Relations - Parent
  employee_organisation_ids: multi_select_optional('EmployeeOrganisation'),
  employee_id_created_bys: multi_select_optional('Employee'),
  employee_id_assigned_tos: multi_select_optional('Employee'),
  employee_id_reviewed_bys: multi_select_optional('Employee'),

  // Enum Filters
  task_state: z_enum_array_optional('Task State', EmployeeTaskState, [], {
    unique: true,
  }),
  task_priority: z_enum_array_optional(
    'Task Priority',
    EmployeeTaskPriority,
    [],
    { unique: true },
  ),

  // Date Filters
  start_date_time_from: z_date_time_optional('Start Date Time From', null, {}),
  start_date_time_to: z_date_time_optional('Start Date Time To', null, {}),
  due_date_time_from: z_date_time_optional('Due Date Time From', null, {
    min_date_time: '2000-01-01T00:00:00Z',
    max_date_time: '2100-12-31T23:59:59Z',
  }),
  due_date_time_to: z_date_time_optional('Due Date Time To', null, {
    min_date_time: '2000-01-01T00:00:00Z',
    max_date_time: '2100-12-31T23:59:59Z',
  }),
  completed_date_time_from: z_date_time_optional(
    'Completed Date Time From',
    null,
    {},
  ),
  completed_date_time_to: z_date_time_optional(
    'Completed Date Time To',
    null,
    {},
  ),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  estimated_hours_from: z_float_mandatory('Estimated Hours From', undefined, {
    min_value: 0,
    max_value: 10000,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  estimated_hours_to: z_float_mandatory('Estimated Hours To', undefined, {
    min_value: 0,
    max_value: 10000,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  progress_percent_from: z_int_mandatory('Progress Percent From', undefined, {
    min_value: 0,
    max_value: 100,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  progress_percent_to: z_int_mandatory('Progress Percent To', undefined, {
    min_value: 0,
    max_value: 100,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  effort_points_from: z_int_mandatory('Effort Points From', undefined, {
    min_value: 0,
    max_value: 1000,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  effort_points_to: z_int_mandatory('Effort Points To', undefined, {
    min_value: 0,
    max_value: 1000,
    coerce: true,
  })
    .nullable()
    .prefault(null),
});
export type EmployeeTaskQueryDTO = z.infer<typeof EmployeeTaskQuerySchema>;

export const EmployeeTaskCacheSchema = z.object({
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeTaskCacheDTO = z.infer<typeof EmployeeTaskCacheSchema>;

export const EmployeeTaskCacheMultipleSchema = z.object({
  employee_organisation_ids: multi_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeTaskCacheMultipleDTO = z.infer<
  typeof EmployeeTaskCacheMultipleSchema
>;

// EmployeeTaskComment Schemas
export const EmployeeTaskCommentSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  comment_text: z_string_mandatory('Comment Text', '', {
    trim: true,
    min_length: 1,
    max_length: 2000,
    case: 'preserve',
  }),
  is_internal: z_boolean_optional('Is Internal', false),

  // Other Field Details

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_task_id: single_select_mandatory('EmployeeTask'),
  employee_id: single_select_optional('Employee', null),

  // Relations - Child
});
export type EmployeeTaskCommentDTO = z.infer<typeof EmployeeTaskCommentSchema>;

export const UpdateEmployeeTaskCommentTextSchema = z.object({
  // On Fields
  employee_task_id: single_select_mandatory('EmployeeTask'),
  employee_task_comment_id: single_select_mandatory('EmployeeTaskComment'),

  // Update Fields
  comment_text: z_string_mandatory('Comment Text', '', {
    trim: true,
    min_length: 1,
    max_length: 2000,
    case: 'preserve',
  }),
  is_internal: z_boolean_optional('Is Internal', false),
});
export type UpdateEmployeeTaskCommentTextDTO = z.infer<
  typeof UpdateEmployeeTaskCommentTextSchema
>;

export const EmployeeTaskCommentQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_task_comment_ids: multi_select_optional('EmployeeTaskComment'),

  // Relations - Parent
  employee_task_ids: multi_select_optional('EmployeeTask'),
  employee_ids: multi_select_optional('Employee'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeTaskCommentQueryDTO = z.infer<
  typeof EmployeeTaskCommentQuerySchema
>;

export const EmployeeTaskCommentCacheSchema = z.object({
  employee_task_id: single_select_mandatory('EmployeeTask'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeTaskCommentCacheDTO = z.infer<
  typeof EmployeeTaskCommentCacheSchema
>;

export const EmployeeTaskCommentCacheMultipleSchema = z.object({
  employee_task_ids: multi_select_mandatory('EmployeeTask'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeTaskCommentCacheMultipleDTO = z.infer<
  typeof EmployeeTaskCommentCacheMultipleSchema
>;

// EmployeeTaskFile Schemas
export const EmployeeTaskFileSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  usage_type: z_string_mandatory('Usage Type', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'preserve',
  }),

  // Other Field Details

  // File Details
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

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent

  // Relations - Child
});
export type EmployeeTaskFileDTO = z.infer<typeof EmployeeTaskFileSchema>;

export const EmployeeTaskFileInputSchema = EmployeeTaskFileSchema.safeExtend({
  // Primary Field
  employee_task_file_id: single_select_mandatory('EmployeeTaskFile').optional(),
});
export type EmployeeTaskFileInputDTO = z.infer<
  typeof EmployeeTaskFileInputSchema
>;

export const EmployeeTaskFileQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_task_file_ids: multi_select_optional('EmployeeTaskFile'),

  // Relations - Parent
  employee_task_ids: multi_select_optional('EmployeeTask'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeTaskFileQueryDTO = z.infer<
  typeof EmployeeTaskFileQuerySchema
>;

// EmployeeTaskHistory Schemas

export const EmployeeTaskHistoryQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_task_history_ids: multi_select_optional('EmployeeTaskHistory'),

  // Relations - Parent
  employee_task_ids: multi_select_optional('EmployeeTask'),

  // Enum Filters
  old_task_state: z_enum_array_optional(
    'Old Task State',
    EmployeeTaskState,
    [],
    { unique: true },
  ),
  new_task_state: z_enum_array_optional(
    'New Task State',
    EmployeeTaskState,
    [],
    { unique: true },
  ),

  // Date Filters
  changed_date_time_from: z_date_time_optional(
    'Changed Date Time From',
    null,
    {},
  ),
  changed_date_time_to: z_date_time_optional('Changed Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeTaskHistoryQueryDTO = z.infer<
  typeof EmployeeTaskHistoryQuerySchema
>;

// EmployeeAttendance Schemas
export const EmployeeAttendanceSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  attendance_date: z_date_mandatory('Attendance Date', undefined, {}),
  attendance_state: z_enum_optional(
    'Attendance State',
    EmployeeAttendanceState,
    EmployeeAttendanceState.Present,
  ),
  check_in_source: z_enum_optional(
    'Check In Source',
    EmployeeCheckInSource,
    EmployeeCheckInSource.Web,
    [
      EmployeeCheckInSource.Web,
      EmployeeCheckInSource.Mobile,
      EmployeeCheckInSource.Device,
      EmployeeCheckInSource.Admin,
    ],
  ),

  // Other Field Details
  check_in_date_time: z_date_time_optional('Check In Date Time', null, {}),
  check_out_date_time: z_date_time_optional('Check Out Date Time', null, {}),
  notes: z_string_optional('Notes', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'sentence_case',
  }),
  location_coordinates: z_float_array_optional(
    'Location Coordinates',
    [],
    { min_items: 0, max_items: 2, unique: false },
    { min_value: -180, max_value: 180, coerce: true },
  ),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_id: single_select_mandatory('Employee'),
  employee_shift_id: single_select_mandatory('EmployeeShift'),

  // Relations - Child
});
export type EmployeeAttendanceDTO = z.infer<typeof EmployeeAttendanceSchema>;

export const UpdateEmployeeAttendanceCheckInSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_attendance_id: single_select_mandatory('EmployeeAttendance'),

  // Update Fields
  check_in_date_time: z_date_time_optional('Check In Date Time', null, {}),
  check_in_source: z_enum_optional(
    'Check In Source',
    EmployeeCheckInSource,
    EmployeeCheckInSource.Web,
    [
      EmployeeCheckInSource.Web,
      EmployeeCheckInSource.Mobile,
      EmployeeCheckInSource.Device,
      EmployeeCheckInSource.Admin,
    ],
  ),
  location_coordinates: z_float_array_optional(
    'Location Coordinates',
    [],
    { min_items: 0, max_items: 2, unique: false },
    { min_value: -180, max_value: 180, coerce: true },
  ),
});
export type UpdateEmployeeAttendanceCheckInDTO = z.infer<
  typeof UpdateEmployeeAttendanceCheckInSchema
>;

export const UpdateEmployeeAttendanceCheckOutSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_attendance_id: single_select_mandatory('EmployeeAttendance'),

  // Update Fields
  check_out_date_time: z_date_time_optional('Check Out Date Time', null, {}),
});
export type UpdateEmployeeAttendanceCheckOutDTO = z.infer<
  typeof UpdateEmployeeAttendanceCheckOutSchema
>;

export const UpdateEmployeeAttendanceCorrectionSchema = z.object({
  // On Fields
  employee_id: single_select_mandatory('Employee'),
  attendance_date: z_date_mandatory('Attendance Date', undefined, {}),

  // Update Fields
  check_in_date_time: z_date_time_optional('Check In Date Time', null, {}),
  check_out_date_time: z_date_time_optional('Check Out Date Time', null, {}),
  attendance_state: z_enum_optional(
    'Attendance State',
    EmployeeAttendanceState,
    EmployeeAttendanceState.Present,
  ),
  correction_note: z_string_optional('Correction Note', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'sentence_case',
  }),
});
export type UpdateEmployeeAttendanceCorrectionDTO = z.infer<
  typeof UpdateEmployeeAttendanceCorrectionSchema
>;

export const UpdateEmployeeAttendanceApprovalSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_attendance_id: single_select_mandatory('EmployeeAttendance'),

  // Update Fields
  is_approved: z_boolean_optional('Is Approved', false),
});
export type UpdateEmployeeAttendanceApprovalDTO = z.infer<
  typeof UpdateEmployeeAttendanceApprovalSchema
>;

export const EmployeeAttendanceQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_attendance_ids: multi_select_optional('EmployeeAttendance'),

  // Relations - Parent
  employee_organisation_ids: multi_select_optional('EmployeeOrganisation'),
  employee_ids: multi_select_optional('Employee'),
  employee_shift_ids: multi_select_optional('EmployeeShift'),

  // Enum Filters
  attendance_state: z_enum_array_optional(
    'Attendance State',
    EmployeeAttendanceState,
    [],
    { unique: true },
  ),
  check_in_source: z_enum_array_optional(
    'Check In Source',
    EmployeeCheckInSource,
    [],
    { unique: true },
  ),

  // Date Filters
  attendance_date_from: z_date_optional('Attendance Date From', null, {}),
  attendance_date_to: z_date_optional('Attendance Date To', null, {}),
  check_in_date_time_from: z_date_time_optional(
    'Check In Date Time From',
    null,
    {},
  ),
  check_in_date_time_to: z_date_time_optional(
    'Check In Date Time To',
    null,
    {},
  ),
  check_out_date_time_from: z_date_time_optional(
    'Check Out Date Time From',
    null,
    {},
  ),
  check_out_date_time_to: z_date_time_optional(
    'Check Out Date Time To',
    null,
    {},
  ),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  worked_minutes_from: z_int_mandatory('Worked Minutes From', undefined, {})
    .nullable()
    .prefault(null),
  worked_minutes_to: z_int_mandatory('Worked Minutes To', undefined, {})
    .nullable()
    .prefault(null),
  break_minutes_from: z_int_mandatory('Break Minutes From', undefined, {})
    .nullable()
    .prefault(null),
  break_minutes_to: z_int_mandatory('Break Minutes To', undefined, {})
    .nullable()
    .prefault(null),
});
export type EmployeeAttendanceQueryDTO = z.infer<
  typeof EmployeeAttendanceQuerySchema
>;

export const EmployeeAttendanceCacheSchema = z.object({
  employee_id: single_select_mandatory('Employee'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeAttendanceCacheDTO = z.infer<
  typeof EmployeeAttendanceCacheSchema
>;

export const EmployeeAttendanceCacheMultipleSchema = z.object({
  employee_ids: multi_select_mandatory('Employee'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeAttendanceCacheMultipleDTO = z.infer<
  typeof EmployeeAttendanceCacheMultipleSchema
>;

// EmployeeAttendanceBreak Schemas
export const EmployeeAttendanceBreakSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  break_type: z_enum_optional(
    'Break Type',
    EmployeeBreakType,
    EmployeeBreakType.Personal,
  ),
  start_date_time: z_date_time_mandatory('Start Date Time', undefined, {}),

  // Other Field Details
  end_date_time: z_date_time_optional('End Date Time', null, {}),
  notes: z_string_optional('Notes', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_attendance_id: single_select_mandatory('EmployeeAttendance'),

  // Relations - Child
});
export type EmployeeAttendanceBreakDTO = z.infer<
  typeof EmployeeAttendanceBreakSchema
>;

export const UpdateEmployeeAttendanceBreakEndSchema = z.object({
  // On Fields
  employee_attendance_id: single_select_mandatory('EmployeeAttendance'),
  employee_attendance_break_id: single_select_mandatory(
    'EmployeeAttendanceBreak',
  ),

  // Update Fields
  end_date_time: z_date_time_optional('End Date Time', null, {}),
  notes: z_string_optional('Notes', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),
});
export type UpdateEmployeeAttendanceBreakEndDTO = z.infer<
  typeof UpdateEmployeeAttendanceBreakEndSchema
>;

export const EmployeeAttendanceBreakQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_attendance_break_ids: multi_select_optional(
    'EmployeeAttendanceBreak',
  ),

  // Relations - Parent
  employee_attendance_ids: multi_select_optional('EmployeeAttendance'),

  // Enum Filters
  break_type: z_enum_array_optional('Break Type', EmployeeBreakType, [], {
    unique: true,
  }),

  // Date Filters
  start_date_time_from: z_date_time_optional('Start Date Time From', null, {}),
  start_date_time_to: z_date_time_optional('Start Date Time To', null, {}),
  end_date_time_from: z_date_time_optional('End Date Time From', null, {}),
  end_date_time_to: z_date_time_optional('End Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  duration_minutes_from: z_int_mandatory('Duration Minutes From', undefined, {})
    .nullable()
    .prefault(null),
  duration_minutes_to: z_int_mandatory('Duration Minutes To', undefined, {})
    .nullable()
    .prefault(null),
});
export type EmployeeAttendanceBreakQueryDTO = z.infer<
  typeof EmployeeAttendanceBreakQuerySchema
>;

export const EmployeeAttendanceBreakCacheSchema = z.object({
  employee_attendance_id: single_select_mandatory('EmployeeAttendance'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeAttendanceBreakCacheDTO = z.infer<
  typeof EmployeeAttendanceBreakCacheSchema
>;

// EmployeeMeetingRoom Schemas
export const EmployeeMeetingRoomSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  room_name: z_string_mandatory('Room Name', '', {
    trim: true,
    min_length: 1,
    max_length: 100,
    case: 'title_case',
  }),
  room_code: z_string_mandatory('Room Code', '', {
    trim: true,
    min_length: 1,
    max_length: 30,
    case: 'upper',
  }),
  capacity: z_int_optional('Capacity', 1, {
    min_value: 1,
    max_value: 1000,
    coerce: true,
  }),

  // Other Field Details
  location: z_string_optional('Location', '', {
    trim: true,
    min_length: 0,
    max_length: 300,
    case: 'preserve',
  }),
  facilities: z_string_array_optional(
    'Facilities',
    [],
    { min_items: 0, max_items: 20, unique: true },
    { trim: true, min_length: 1, max_length: 100, case: 'lower' },
  ),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),

  // Relations - Child
});
export type EmployeeMeetingRoomDTO = z.infer<typeof EmployeeMeetingRoomSchema>;

export const EmployeeMeetingRoomQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_meeting_room_ids: multi_select_optional('EmployeeMeetingRoom'),

  // Relations - Parent
  employee_organisation_ids: multi_select_optional('EmployeeOrganisation'),

  // Enum Filters

  // Date Filters
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  capacity_from: z_int_mandatory('Capacity From', undefined, {
    min_value: 1,
    max_value: 1000,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  capacity_to: z_int_mandatory('Capacity To', undefined, {
    min_value: 1,
    max_value: 1000,
    coerce: true,
  })
    .nullable()
    .prefault(null),
});
export type EmployeeMeetingRoomQueryDTO = z.infer<
  typeof EmployeeMeetingRoomQuerySchema
>;

export const EmployeeMeetingRoomCacheSchema = z.object({
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeMeetingRoomCacheDTO = z.infer<
  typeof EmployeeMeetingRoomCacheSchema
>;

export const EmployeeMeetingRoomCacheMultipleSchema = z.object({
  employee_organisation_ids: multi_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeMeetingRoomCacheMultipleDTO = z.infer<
  typeof EmployeeMeetingRoomCacheMultipleSchema
>;

// EmployeeMeeting Schemas
export const EmployeeMeetingSchema = z.object({
  // Primary Field

  // File Inline

  // File Inline - Meeting Agenda (meeting_agenda)
  meeting_agenda_file_type: z_enum_optional(
    'File Type',
    FileType,
    FileType.NoFile,
  ),
  meeting_agenda_url: z_string_optional('File URL', '', { max_length: 300 }),
  meeting_agenda_key: z_string_optional('File Key', '', { max_length: 300 }),
  meeting_agenda_name: z_string_optional('File Name', '', { max_length: 300 }),
  meeting_agenda_description: z_string_optional('File Description', '', {
    max_length: 2000,
  }),
  meeting_agenda_size: z_int_optional('File Size', 0, {
    min_value: 0,
    max_value: 2147483647,
  }),
  meeting_agenda_metadata: z_json_object_optional('File Metadata', {}),
  meeting_agenda_file_provider: z_enum_optional(
    'File Provider',
    FileProvider,
    FileProvider.NoFileProvider,
  ),

  // Main Field Details
  meeting_title: z_string_mandatory('Meeting Title', '', {
    trim: true,
    min_length: 1,
    max_length: 200,
    case: 'preserve',
  }),
  meeting_code: z_string_optional('Meeting Code', '', {
    trim: true,
    min_length: 0,
    max_length: 50,
    case: 'upper',
  }),
  meeting_state: z_enum_optional(
    'Meeting State',
    EmployeeMeetingState,
    EmployeeMeetingState.Scheduled,
  ),
  meeting_mode: z_enum_optional(
    'Meeting Mode',
    EmployeeMeetingMode,
    EmployeeMeetingMode.Online,
  ),
  start_date_time: z_date_time_mandatory('Start Date Time', undefined, {}),
  end_date_time: z_date_time_mandatory('End Date Time', undefined, {}),
  is_confidential: z_boolean_optional('Is Confidential', false),
  reminder_minutes: z_int_optional('Reminder Minutes', 15, {
    min_value: 0,
    max_value: 10080,
    coerce: true,
  }),

  // Other Field Details
  meeting_url: z_string_optional('Meeting Url', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),
  agenda: z_string_optional('Agenda', '', {
    trim: true,
    min_length: 0,
    max_length: 2000,
    case: 'preserve',
  }),
  minutes: z_string_optional('Minutes', '', {
    trim: true,
    min_length: 0,
    max_length: 4000,
    case: 'preserve',
  }),
  meeting_settings: z_json_object_optional('Meeting Settings', {}),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_id_organiser: single_select_mandatory('Employee'),
  employee_id_minutes_owner: single_select_optional('Employee', null),
  employee_meeting_room_id: single_select_optional('EmployeeMeetingRoom', null),
  employee_task_id: single_select_optional('EmployeeTask', null),

  // Relations - Child
});
export type EmployeeMeetingDTO = z.infer<typeof EmployeeMeetingSchema>;

export const UpdateEmployeeMeetingScheduleSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_meeting_id: single_select_mandatory('EmployeeMeeting'),

  // Update Fields
  start_date_time: z_date_time_mandatory('Start Date Time', undefined, {}),
  end_date_time: z_date_time_mandatory('End Date Time', undefined, {}),
  employee_meeting_room_id: single_select_optional('EmployeeMeetingRoom', null),
  meeting_mode: z_enum_optional(
    'Meeting Mode',
    EmployeeMeetingMode,
    EmployeeMeetingMode.Online,
  ),
  meeting_url: z_string_optional('Meeting Url', '', {
    trim: true,
    min_length: 0,
    max_length: 500,
    case: 'preserve',
  }),
});
export type UpdateEmployeeMeetingScheduleDTO = z.infer<
  typeof UpdateEmployeeMeetingScheduleSchema
>;

export const UpdateEmployeeMeetingMinutesSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_meeting_id: single_select_mandatory('EmployeeMeeting'),

  // Update Fields
  minutes: z_string_optional('Minutes', '', {
    trim: true,
    min_length: 0,
    max_length: 4000,
    case: 'preserve',
  }),
  employee_id_minutes_owner: single_select_optional('Employee', null),
});
export type UpdateEmployeeMeetingMinutesDTO = z.infer<
  typeof UpdateEmployeeMeetingMinutesSchema
>;

export const UpdateEmployeeMeetingStateSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_meeting_id: single_select_mandatory('EmployeeMeeting'),

  // Update Fields
  meeting_state: z_enum_optional(
    'Meeting State',
    EmployeeMeetingState,
    EmployeeMeetingState.Scheduled,
  ),
  status: z_enum_optional('Status', Status, Status.Active),
});
export type UpdateEmployeeMeetingStateDTO = z.infer<
  typeof UpdateEmployeeMeetingStateSchema
>;

export const UpdateEmployeeMeetingTaskSchema = z.object({
  // On Fields
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  employee_meeting_id: single_select_mandatory('EmployeeMeeting'),

  // Update Fields
  employee_task_id: single_select_optional('EmployeeTask', null),
});
export type UpdateEmployeeMeetingTaskDTO = z.infer<
  typeof UpdateEmployeeMeetingTaskSchema
>;

export const EmployeeMeetingQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_meeting_ids: multi_select_optional('EmployeeMeeting'),

  // Relations - Parent
  employee_organisation_ids: multi_select_optional('EmployeeOrganisation'),
  employee_id_organisers: multi_select_optional('Employee'),
  employee_id_minutes_owners: multi_select_optional('Employee'),
  employee_meeting_room_ids: multi_select_optional('EmployeeMeetingRoom'),
  employee_task_ids: multi_select_optional('EmployeeTask'),

  // Enum Filters
  meeting_state: z_enum_array_optional(
    'Meeting State',
    EmployeeMeetingState,
    [],
    { unique: true },
  ),
  meeting_mode: z_enum_array_optional('Meeting Mode', EmployeeMeetingMode, [], {
    unique: true,
  }),

  // Date Filters
  start_date_time_from: z_date_time_optional('Start Date Time From', null, {}),
  start_date_time_to: z_date_time_optional('Start Date Time To', null, {}),
  end_date_time_from: z_date_time_optional('End Date Time From', null, {}),
  end_date_time_to: z_date_time_optional('End Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
  reminder_minutes_from: z_int_mandatory('Reminder Minutes From', undefined, {
    min_value: 0,
    max_value: 10080,
    coerce: true,
  })
    .nullable()
    .prefault(null),
  reminder_minutes_to: z_int_mandatory('Reminder Minutes To', undefined, {
    min_value: 0,
    max_value: 10080,
    coerce: true,
  })
    .nullable()
    .prefault(null),
});
export type EmployeeMeetingQueryDTO = z.infer<
  typeof EmployeeMeetingQuerySchema
>;

export const EmployeeMeetingCacheSchema = z.object({
  employee_organisation_id: single_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeMeetingCacheDTO = z.infer<
  typeof EmployeeMeetingCacheSchema
>;

export const EmployeeMeetingCacheMultipleSchema = z.object({
  employee_organisation_ids: multi_select_mandatory('EmployeeOrganisation'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeMeetingCacheMultipleDTO = z.infer<
  typeof EmployeeMeetingCacheMultipleSchema
>;

// EmployeeMeetingParticipant Schemas
export const EmployeeMeetingParticipantSchema = z.object({
  // Primary Field

  // File Inline

  // Main Field Details
  participant_role: z_enum_optional(
    'Participant Role',
    EmployeeMeetingParticipantRole,
    EmployeeMeetingParticipantRole.Attendee,
  ),
  response_state: z_enum_optional(
    'Response State',
    EmployeeMeetingResponseState,
    EmployeeMeetingResponseState.Pending,
  ),
  is_required: z_boolean_optional('Is Required', false),

  // Other Field Details
  joined_date_time: z_date_time_optional('Joined Date Time', null, {}),
  left_date_time: z_date_time_optional('Left Date Time', null, {}),
  response_note: z_string_optional('Response Note', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),

  // Admin Managed

  // Metadata
  status: z_enum_optional('Status', Status, Status.Active),

  // Relations - Parent
  employee_meeting_id: single_select_mandatory('EmployeeMeeting'),
  employee_id: single_select_mandatory('Employee'),

  // Relations - Child
});
export type EmployeeMeetingParticipantDTO = z.infer<
  typeof EmployeeMeetingParticipantSchema
>;

export const UpdateEmployeeMeetingResponseSchema = z.object({
  // On Fields
  employee_meeting_id: single_select_mandatory('EmployeeMeeting'),
  employee_id: single_select_mandatory('Employee'),

  // Update Fields
  response_state: z_enum_optional(
    'Response State',
    EmployeeMeetingResponseState,
    EmployeeMeetingResponseState.Pending,
  ),
  response_note: z_string_optional('Response Note', '', {
    trim: true,
    min_length: 0,
    max_length: 1000,
    case: 'preserve',
  }),
});
export type UpdateEmployeeMeetingResponseDTO = z.infer<
  typeof UpdateEmployeeMeetingResponseSchema
>;

export const UpdateEmployeeMeetingParticipationSchema = z.object({
  // On Fields
  employee_meeting_id: single_select_mandatory('EmployeeMeeting'),
  employee_meeting_participant_id: single_select_mandatory(
    'EmployeeMeetingParticipant',
  ),

  // Update Fields
  joined_date_time: z_date_time_optional('Joined Date Time', null, {}),
  left_date_time: z_date_time_optional('Left Date Time', null, {}),
  participant_role: z_enum_optional(
    'Participant Role',
    EmployeeMeetingParticipantRole,
    EmployeeMeetingParticipantRole.Attendee,
  ),
  is_required: z_boolean_optional('Is Required', false),
});
export type UpdateEmployeeMeetingParticipationDTO = z.infer<
  typeof UpdateEmployeeMeetingParticipationSchema
>;

export const EmployeeMeetingParticipantQuerySchema = BaseQuerySchema.extend({
  // Primary Field
  employee_meeting_participant_ids: multi_select_optional(
    'EmployeeMeetingParticipant',
  ),

  // Relations - Parent
  employee_meeting_ids: multi_select_optional('EmployeeMeeting'),
  employee_ids: multi_select_optional('Employee'),

  // Enum Filters
  participant_role: z_enum_array_optional(
    'Participant Role',
    EmployeeMeetingParticipantRole,
    [],
    { unique: true },
  ),
  response_state: z_enum_array_optional(
    'Response State',
    EmployeeMeetingResponseState,
    [],
    { unique: true },
  ),

  // Date Filters
  joined_date_time_from: z_date_time_optional(
    'Joined Date Time From',
    null,
    {},
  ),
  joined_date_time_to: z_date_time_optional('Joined Date Time To', null, {}),
  left_date_time_from: z_date_time_optional('Left Date Time From', null, {}),
  left_date_time_to: z_date_time_optional('Left Date Time To', null, {}),
  added_date_time_from: z_date_time_optional('Added Date Time From', null, {}),
  added_date_time_to: z_date_time_optional('Added Date Time To', null, {}),

  // Number Filters
});
export type EmployeeMeetingParticipantQueryDTO = z.infer<
  typeof EmployeeMeetingParticipantQuerySchema
>;

export const EmployeeMeetingParticipantCacheSchema = z.object({
  employee_meeting_id: single_select_mandatory('EmployeeMeeting'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeMeetingParticipantCacheDTO = z.infer<
  typeof EmployeeMeetingParticipantCacheSchema
>;

export const EmployeeMeetingParticipantCacheMultipleSchema = z.object({
  employee_meeting_ids: multi_select_mandatory('EmployeeMeeting'),
  date_format_id: single_select_optional('DateFormat'),
  time_zone_id: single_select_optional('TimeZone'),
});
export type EmployeeMeetingParticipantCacheMultipleDTO = z.infer<
  typeof EmployeeMeetingParticipantCacheMultipleSchema
>;
