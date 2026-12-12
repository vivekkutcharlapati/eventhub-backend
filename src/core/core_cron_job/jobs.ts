export const APP_NAME = 'ACV_AGRO_NEST_APIS';

const MAIN_CRON_JOBS = [];

const CORE_CRON_JOBS = [
  {
    app_name: APP_NAME,
    category_name: 'CORE',
    sub_category_name: 'CORE',
    job_name: 'CORE RESET CACHE DATA',
    job_description: 'Resets All Core Modules Cache Data',
    cron_name: 'reset_core_cache_data_every_day',
    cron_expression: '0 00 20 * * *',
    cron_expression_description: 'Every Day at 20:00:00 UTC (01:30:00 IST)',
  },
  {
    app_name: APP_NAME,
    category_name: 'CORE',
    sub_category_name: 'AWS',
    job_name: 'DELETE OLD AWS FILE KEYS',
    job_description: 'Deletes AWS File Keys Older Than Two Days',
    cron_name: 'delete_old_records_from_aws_file_key',
    cron_expression: '0 05 20 * * *',
    cron_expression_description: 'Every Day at 20:05:00 UTC (01:35:00 IST)',
  },
  {
    app_name: APP_NAME,
    category_name: 'CORE',
    sub_category_name: 'CRONJOB',
    job_name: 'DELETE CRONJOB LOG DATA',
    job_description: 'Deletes Cron Job Log Data',
    cron_name: 'delete_all_cron_job_log_data',
    cron_expression: '0 10 20 * * *',
    cron_expression_description: 'Every Day at 20:10:00 UTC (01:40:00 IST)',
  },
  {
    app_name: APP_NAME,
    category_name: 'CORE',
    sub_category_name: 'EXTERNAL_API',
    job_name: 'DELETE EXTERNAL API LOG DATA BEFORE_3_MONTHS',
    job_description: 'Deletes External API Log Data Before 3 Months',
    cron_name: 'delete_all_external_api_log_data_before_3_months',
    cron_expression: '0 15 20 * * *',
    cron_expression_description: 'Every Day at 20:15:00 UTC (01:45:00 IST)',
  },
  {
    app_name: APP_NAME,
    category_name: 'CORE',
    sub_category_name: 'PUSH',
    job_name: 'REFRESH USER FCM TOKENS',
    job_description: 'Refreshes User FCM Tokens',
    cron_name: 'refresh_fcm_tokens_map',
    cron_expression: '0 20 20 * * *',
    cron_expression_description: 'Every Day at 20:20:00 UTC (01:50:00 IST)',
  },
];

const UPDATE_JOINS_CRON_JOBS = [
  // MASTER MAIN
  {
    app_name: APP_NAME,
    category_name: 'JOINS',
    sub_category_name: 'MASTER_MAIN',
    job_name: 'COUNTRY NAME JOINS EASY DATA',
    job_description: 'Updates All Country Name Join Easy Data',
    cron_name: 'update_all_country_name_join_easy_data',
    cron_expression: '0 00 04 * * *',
    cron_expression_description: 'Every Day at 04:00:00 UTC (09:30:00 IST)',
  },
  {
    app_name: APP_NAME,
    category_name: 'JOINS',
    sub_category_name: 'MASTER_MAIN',
    job_name: 'DATE FORMAT DETAILS JOINS EASY DATA',
    job_description: 'Updates All Date Format Details Join Easy Data',
    cron_name: 'update_all_date_format_details_join_easy_data',
    cron_expression: '0 02 04 * * *',
    cron_expression_description: 'Every Day at 04:02:00 UTC (09:32:00 IST)',
  },
  {
    app_name: APP_NAME,
    category_name: 'JOINS',
    sub_category_name: 'MASTER_MAIN',
    job_name: 'TIME ZONE DETAILS JOINS EASY DATA',
    job_description: 'Updates All Time Zone Details Join Easy Data',
    cron_name: 'update_all_time_zone_details_join_easy_data',
    cron_expression: '0 04 04 * * *',
    cron_expression_description: 'Every Day at 04:04:00 UTC (09:34:00 IST)',
  },
  {
    app_name: APP_NAME,
    category_name: 'JOINS',
    sub_category_name: 'USER_ADMIN',
    job_name: 'USER ADMIN DETAILS JOINS EASY DATA',
    job_description: 'Updates All User Admin Details Join Easy Data',
    cron_name: 'update_all_admin_name_join_easy_data',
    cron_expression: '0 08 04 * * *',
    cron_expression_description: 'Every Day at 04:08:00 UTC (09:38:00 IST)',
  },
];

export const JOBS = [
  ...MAIN_CRON_JOBS,
  ...CORE_CRON_JOBS,
  ...UPDATE_JOINS_CRON_JOBS,
];
