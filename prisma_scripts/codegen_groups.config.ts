export type CodegenGroupConfig = {
  code_path: string;
  documentation_path: string;
  file_name: string;
};

export const only_documentation = false;
export const include_documentation = false;

export const codegenGroups = {
  core_storage_file: {
    code_path: 'src/core/core_storage_file',
    documentation_path: 'core/core_storage_file',
    file_name: 'CoreStorageFile',
  },
  core_cron_job: {
    code_path: 'src/core/core_cron_job',
    documentation_path: 'core/core_cron_job',
    file_name: 'CoreCronJob',
  },
  date_format: {
    code_path: 'src/core/core_date_time/date_format',
    documentation_path: 'core/core_date_time',
    file_name: 'DateFormat',
  },
  time_zone: {
    code_path: 'src/core/core_date_time/time_zone',
    documentation_path: 'core/core_date_time',
    file_name: 'TimeZone',
  },
  api_data_share_management: {
    code_path: 'src/core/core_external_api/api_data_share_management',
    documentation_path: 'core/core_external_api',
    file_name: 'ApiDataShareManagement',
  },
  api_data_push_management: {
    code_path: 'src/core/core_external_api/api_data_push_management',
    documentation_path: 'core/core_external_api',
    file_name: 'ApiDataPushManagement',
  },
  api_data_sync_management: {
    code_path: 'src/core/core_external_api/api_data_sync_management',
    documentation_path: 'core/core_external_api',
    file_name: 'ApiDataSyncManagement',
  },
  core_health: {
    code_path: 'src/core/core_health',
    documentation_path: 'core/core_health',
    file_name: 'CoreHealth',
  },
  core_website: {
    code_path: 'src/core/core_website',
    documentation_path: 'core/core_website',
    file_name: 'CoreWebsite',
  },
  mail_log: {
    code_path: 'src/core/core_communication/mail_log',
    documentation_path: 'core/core_communication',
    file_name: 'MailLog',
  },
  sms_log: {
    code_path: 'src/core/core_communication/sms_log',
    documentation_path: 'core/core_communication',
    file_name: 'SMSLog',
  },
  whats_app_log: {
    code_path: 'src/core/core_communication/whats_app_log',
    documentation_path: 'core/core_communication',
    file_name: 'WhatsAppLog',
  },
  notification_log: {
    code_path: 'src/core/core_communication/notification_log',
    documentation_path: 'core/core_communication',
    file_name: 'NotificationLog',
  },
  vendor_masters: {
    code_path: 'src/modules/vendor_master',
    documentation_path: 'modules/vendor',
    file_name: 'VendorMaster',
  },
  vendor: {
    code_path: 'src/modules/vendor',
    documentation_path: 'modules/vendor',
    file_name: 'Vendor',
  },
  employee_master: {
    code_path: 'src/modules/employee_master',
    documentation_path: 'modules/employee',
    file_name: 'EmployeeMaster',
  },
  employee_management: {
    code_path: 'src/modules/employee_management',
    documentation_path: 'modules/employee',
    file_name: 'EmployeeManagement',
  },
  employee_task: {
    code_path: 'src/modules/employee_task',
    documentation_path: 'modules/employee',
    file_name: 'EmployeeTask',
  },
  employee_attendance: {
    code_path: 'src/modules/employee_attendance',
    documentation_path: 'modules/employee',
    file_name: 'EmployeeAttendance',
  },
  employee_meeting: {
    code_path: 'src/modules/employee_meeting',
    documentation_path: 'modules/employee',
    file_name: 'EmployeeMeeting',
  },
} satisfies Record<string, CodegenGroupConfig>;

export type CodegenGroupName = keyof typeof codegenGroups;
