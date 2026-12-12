import { isValidUUID } from 'src/core_global_utils/common_utils/common_utils';
import {
  redis_acquire_job_lock,
  type RedisJobLock,
} from 'src/core_global_utils/redis_utils/redis_external_api_utils';
import { get_report_date_range } from 'src/core_global_utils/date_utils/date_report_utils';
import {
  forwardRef,
  Inject,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SchedulerRegistry } from '@nestjs/schedule';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import {
  ApiDataSyncManagement,
  APISyncRunType,
  Status,
  YesNo,
} from '@prisma/client';
import { PrismaPostgreDBService } from 'src/core/core_database_connection/prisma_postgre_db.service';
import {
  FBR,
  errorFBR,
  pageFBR,
  simpleCustomFBR,
} from 'src/core_global_utils/response_utils/response_utils';
import {
  d_int,
  d_string,
} from 'src/core_global_utils/zod_utils/zod_data_utils';
import {
  clear_redis_all,
  redis_save_json,
} from 'src/core_global_utils/redis_utils/redis_utils';
import { CoreCronJobCustomService } from 'src/core/core_cron_job/core_cron_job_custom.service';
import type { ExternalApiSyncReportDTO } from './api_data_sync_management_custom.controller';

// Cache Keys
const cache_key_api_sync = `${process.env.REDIS_CACHE_KEY}_api_sync_m_`;
const cache_key_sync_lock = `${process.env.REDIS_CACHE_KEY}_api_sync_lock_`;
const INTERVAL_PREFIX = 'api_data_sync_';
const MIN_FREQUENCY_SECONDS = 5;
const MAX_MESSAGE_LENGTH = 1000;
const DUMMY_MAX_PAGES = 50;
export type ApiDataSyncResult = {
  status: YesNo;
  message: string;
};
export type ApiDataSyncHandler = (
  api: ApiDataSyncManagement,
) => Promise<ApiDataSyncResult>;
type ExternalApiSyncRunResult = {
  status: boolean;
  message: string;
};
@Injectable()
export class ApiDataSyncManagementCustomService implements OnModuleInit {
  private readonly logger = new Logger(ApiDataSyncManagementCustomService.name);
  private readonly running = new Set<string>();
  private readonly locks = new Map<string, RedisJobLock>();
  private resync_running: Promise<void> | null = null;
  private readonly handlers = new Map<string, ApiDataSyncHandler>([
    ['dummy_heartbeat_data_sync', (api) => this.dummy_heartbeat_data_sync(api)],
    [
      'dummy_paged_pull_data_sync',
      (api) => this.dummy_paged_pull_data_sync(api),
    ],
  ]);

  constructor(
    private readonly prisma: PrismaPostgreDBService,
    @InjectRedis() private readonly redis: Redis,
    private readonly scheduler: SchedulerRegistry,
    @Inject(forwardRef(() => CoreCronJobCustomService))
    private readonly _cron: CoreCronJobCustomService,
  ) {}

  // Initialization
  async onModuleInit() {
    if ('Yes' === process.env.IS_CRON_JOBS_RUNS) {
      await this.reset_cache();
    }
  }
  // Cache Reset
  @OnEvent('cache.reset.api_data_sync_management')
  async reset_cache() {
    try {
      await clear_redis_all(this.redis, cache_key_api_sync, '');
      const task = (this.resync_running ?? Promise.resolve())
        .catch(() => undefined)
        .then(() => this.resync_all_sync_jobs());
      this.resync_running = task;
      try {
        await task;
      } finally {
        if (this.resync_running === task) this.resync_running = null;
      }
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'Sync cache reset failed.',
      );
    }
  }

  // Manual Sync
  async sync_now(api_data_sync_id: string): Promise<FBR> {
    if (!isValidUUID(api_data_sync_id))
      return simpleCustomFBR(false, 'Invalid UUID format.');
    try {
      const result = await this.run_sync_job(
        api_data_sync_id,
        APISyncRunType.Manual,
        true,
      );
      return simpleCustomFBR(result.status, result.message);
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'Sync failed.',
      );
      return errorFBR(error instanceof Error ? error.message : 'Sync failed.');
    }
  }

  // Reports
  async get_external_apis_daily(dto: ExternalApiSyncReportDTO): Promise<FBR> {
    try {
      const { start, end } = this.getDailyRangeFromDate(dto.date);
      return this.get_external_api_sync_stats_between(start, end);
    } catch (error: any) {
      return errorFBR(error?.message);
    }
  }

  async get_external_apis_monthly(dto: ExternalApiSyncReportDTO): Promise<FBR> {
    try {
      const { start, end } = this.getMonthlyRangeFromDate(dto.date);
      return this.get_external_api_sync_stats_between(start, end);
    } catch (error: any) {
      return errorFBR(error?.message);
    }
  }

  private getDailyRangeFromDate(dateStr: string) {
    return get_report_date_range(dateStr, 'daily');
  }

  private getMonthlyRangeFromDate(dateStr: string) {
    return get_report_date_range(dateStr, 'monthly');
  }

  private async get_external_api_sync_stats_between(
    start: Date,
    end: Date,
  ): Promise<FBR> {
    try {
      const allApis = await this.prisma.apiDataSyncManagement.findMany({
        where: { status: Status.Active },
        select: {
          api_name: true,
          vendor_name: true,
        },
      });
      if (!allApis || allApis.length === 0) {
        return pageFBR(0, 0, 0, 0, []);
      }
      const rows = await this.prisma.apiDataSyncRunLog.groupBy({
        by: ['api_name', 'vendor_name', 'run_status'],
        where: {
          run_date_time: {
            gte: start,
            lt: end,
          },
          status: Status.Active,
        },
        _count: {
          _all: true,
        },
      });
      const map = new Map<
        string,
        {
          api_name: string;
          vendor_name: string;
          success_count: number;
          failed_count: number;
          total_count: number;
        }
      >();
      for (const api of allApis) {
        const api_name = api.api_name || 'UNKNOWN';
        const vendor_name = api.vendor_name || 'UNKNOWN';
        const key = JSON.stringify([api_name, vendor_name]);
        map.set(key, {
          api_name,
          vendor_name,
          success_count: 0,
          failed_count: 0,
          total_count: 0,
        });
      }
      for (const row of rows) {
        const api_name = row.api_name || 'UNKNOWN';
        const vendor_name = row.vendor_name || 'UNKNOWN';
        const key = JSON.stringify([api_name, vendor_name]);
        const obj = map.get(key);
        if (!obj) continue;
        if (row.run_status === YesNo.Yes) {
          obj.success_count += row._count._all;
        } else {
          obj.failed_count += row._count._all;
        }
        obj.total_count = obj.success_count + obj.failed_count;
      }
      const results = Array.from(map.values());
      return pageFBR(results.length, results.length, 0, 0, results);
    } catch (error: any) {
      return errorFBR(error?.message);
    }
  }

  // API Lookup
  private async get_sync_api_details(
    api_data_sync_id: string,
  ): Promise<ApiDataSyncManagement | null> {
    const key = cache_key_api_sync + api_data_sync_id;
    const cached = await this.redis.get(key);
    if (cached) {
      try {
        const row = JSON.parse(cached) as ApiDataSyncManagement;
        if (row && row.api_data_sync_id === api_data_sync_id) return row;
      } catch {}
      await this.redis.del(key);
    }

    const row = await this.prisma.apiDataSyncManagement.findUnique({
      where: { api_data_sync_id },
    });
    if (!row) return null;
    await redis_save_json(this.redis, key, row);
    return row;
  }

  // Scheduling
  private async resync_all_sync_jobs() {
    const rows = await this.prisma.apiDataSyncManagement.findMany({
      where: { is_enabled: YesNo.Yes, status: Status.Active },
      select: {
        api_data_sync_id: true,
        api_name: true,
        frequency_seconds: true,
      },
    });
    const existing_names = this.scheduler
      .getIntervals()
      .filter((n) => n.startsWith(INTERVAL_PREFIX));
    for (const interval_name of existing_names) {
      try {
        this.scheduler.deleteInterval(interval_name);
      } catch {}
    }
    let scheduled_count = 0;
    let skipped_count = 0;
    for (const row of rows) {
      if (process.env.IS_CRON_JOBS_RUNS !== YesNo.Yes) break;
      if (!this.handlers.has(row.api_name)) {
        skipped_count++;
        continue; // No handler registered for this api_name -> nothing to schedule
      }
      this.schedule_sync_job(row.api_data_sync_id, row.frequency_seconds);
      scheduled_count++;
    }
    this.logger.log(
      `Sync job resync complete. Scheduled: ${scheduled_count}, Skipped (no handler): ${skipped_count}.`,
    );
  }

  private schedule_sync_job(
    api_data_sync_id: string,
    frequency_seconds: number,
  ) {
    const interval_name = INTERVAL_PREFIX + api_data_sync_id;
    const seconds = Math.max(d_int(frequency_seconds), MIN_FREQUENCY_SECONDS);
    const ms = seconds * 1000;
    if (!Number.isSafeInteger(ms) || ms > 2147483647) {
      this.logger.warn('Job frequency exceeds the supported timer range.');
      return;
    }
    const interval = setInterval(() => {
      this.run_sync_job(
        api_data_sync_id,
        APISyncRunType.Scheduled,
        false,
      ).catch((error: any) => {
        this.logger.error(
          `Unhandled error in sync job ${api_data_sync_id}: ${error?.message}`,
        );
      });
    }, ms);
    this.scheduler.addInterval(interval_name, interval);
  }

  private unschedule_sync_job(api_data_sync_id: string) {
    const interval_name = INTERVAL_PREFIX + api_data_sync_id;
    try {
      this.scheduler.deleteInterval(interval_name);
    } catch {}
  }

  // Sync Runner
  private async run_sync_job(
    api_data_sync_id: string,
    run_type: APISyncRunType,
    manual_run: boolean,
  ): Promise<ExternalApiSyncRunResult> {
    if (this.running.has(api_data_sync_id))
      return { status: false, message: 'Sync already running.' };
    if (!manual_run && process.env.IS_CRON_JOBS_RUNS !== YesNo.Yes)
      return { status: false, message: 'Cron execution is disabled.' };
    this.running.add(api_data_sync_id);
    try {
      const api = await this.get_sync_api_details(api_data_sync_id);
      if (
        !api ||
        api.status !== Status.Active ||
        (!manual_run && api.is_enabled !== YesNo.Yes)
      ) {
        if (!manual_run) this.unschedule_sync_job(api_data_sync_id);
        return {
          status: false,
          message: !api
            ? 'API Sync not found.'
            : 'API Sync is disabled or inactive.',
        };
      }
      const handler = this.handlers.get(api.api_name);
      if (!handler) {
        if (!manual_run) this.unschedule_sync_job(api_data_sync_id);
        return {
          status: false,
          message: `No sync handler found for ${api.api_name}.`,
        };
      }
      const lock = await this.acquire_sync_lock(api_data_sync_id);
      if (!lock)
        return {
          status: false,
          message:
            'Sync already running. Please try again after the current run finishes.',
        };
      this.locks.set(api_data_sync_id, lock);

      let result: ApiDataSyncResult;
      try {
        result = await handler(api);
      } catch (error) {
        result = {
          status: YesNo.No,
          message:
            error instanceof Error ? error.message : 'Unknown sync error.',
        };
      }
      const run_status = result.status === YesNo.Yes ? YesNo.Yes : YesNo.No;
      const message =
        d_string(result.message) ||
        (run_status === YesNo.Yes
          ? 'Sync completed successfully.'
          : 'Sync failed.');

      // Record the outcome once; a logging failure must not create a second run log.
      await lock.assert_owned();
      await this.finalize_sync(api, run_type, run_status, message);
      return { status: run_status === YesNo.Yes, message };
    } finally {
      await this.release_sync_lock(api_data_sync_id);
      this.running.delete(api_data_sync_id);
    }
  }

  // Job Locks
  private async acquire_sync_lock(
    api_data_sync_id: string,
  ): Promise<RedisJobLock | null> {
    return redis_acquire_job_lock(
      this.redis,
      cache_key_sync_lock + api_data_sync_id,
    );
  }

  private async release_sync_lock(api_data_sync_id: string): Promise<void> {
    const lock = this.locks.get(api_data_sync_id);
    this.locks.delete(api_data_sync_id);
    if (!lock) return;
    try {
      await lock.release();
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'Lock release failed.',
      );
    }
  }

  // Run Logging
  private async finalize_sync(
    api: ApiDataSyncManagement,
    run_type: APISyncRunType,
    run_status: YesNo,
    run_message: string,
  ) {
    const now = new Date();
    const message = run_message.slice(0, MAX_MESSAGE_LENGTH);
    await this.prisma.$transaction(async (tx) => {
      await tx.apiDataSyncRunLog.create({
        data: {
          api_data_sync_id: api.api_data_sync_id,
          api_name: api.api_name,
          vendor_name: api.vendor_name,
          run_type,
          run_date_time: now,
          run_status,
          run_message: message,
        },
      });
      await tx.apiDataSyncManagement.update({
        where: { api_data_sync_id: api.api_data_sync_id },
        data: {
          last_run_date_time: now,
          last_run_status: run_status,
          last_run_message: message,
        },
      });
    });
    try {
      await this.redis.del(cache_key_api_sync + api.api_data_sync_id);
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'Sync cache refresh failed.',
      );
    }
  }

  // Log Cleanup
  @OnEvent('delete_all_external_api_sync_log_data_before_3_months.start')
  async delete_all_external_api_sync_log_data_before_3_months() {
    await this._cron.cron_job_running(
      'delete_all_external_api_sync_log_data_before_3_months',
    );
    const THREE_MONTHS_AGO = new Date();
    THREE_MONTHS_AGO.setDate(THREE_MONTHS_AGO.getDate() - 90);
    try {
      const result = await this.prisma.apiDataSyncRunLog.deleteMany({
        where: {
          added_date_time: {
            lt: THREE_MONTHS_AGO,
          },
        },
      });
      await this._cron.cron_job_success(
        'delete_all_external_api_sync_log_data_before_3_months',
        `External API Sync Log CLEANUP → Deleted ${result.count} ApiDataSyncRunLog records older than 3 Months`,
      );
    } catch (error: any) {
      await this._cron.cron_job_failed(
        'delete_all_external_api_sync_log_data_before_3_months',
        error?.message,
      );
    }
  }

  // Sync Handlers
  private async dummy_heartbeat_data_sync(
    api: ApiDataSyncManagement,
  ): Promise<ApiDataSyncResult> {
    const url = process.env.DUMMY_SYNC_URL;
    if (!url) {
      return { status: YesNo.No, message: 'DUMMY_SYNC_URL is not configured.' };
    }
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) {
        return { status: YesNo.No, message: `HTTP ${res.status}` };
      }
      const body: unknown = await res.json();
      const count = Array.isArray(body) ? body.length : 0;
      return {
        status: YesNo.Yes,
        message: `${api.vendor_name} reachable, ${count} record(s) available.`,
      };
    } catch (error: any) {
      return { status: YesNo.No, message: error?.message ?? 'Unknown error.' };
    }
  }

  private async dummy_paged_pull_data_sync(
    api: ApiDataSyncManagement,
  ): Promise<ApiDataSyncResult> {
    const base_url = process.env.DUMMY_SYNC_URL;
    if (!base_url) {
      return { status: YesNo.No, message: 'DUMMY_SYNC_URL is not configured.' };
    }
    let valid = 0;
    let skipped = 0;
    let reached_limit = true;
    try {
      for (let page = 1; page <= DUMMY_MAX_PAGES; page++) {
        const page_url = new URL(base_url);
        page_url.searchParams.set('page', String(page));
        const res = await fetch(page_url, {
          signal: AbortSignal.timeout(30_000),
        });
        if (!res.ok) {
          return {
            status: YesNo.No,
            message: `HTTP ${res.status} on page ${page} after ${valid} record(s).`,
          };
        }
        const records: unknown = await res.json();
        if (!Array.isArray(records)) {
          return {
            status: YesNo.No,
            message: `Page ${page} was not a JSON array.`,
          };
        }
        if (records.length === 0) {
          reached_limit = false;
          break;
        }
        for (const record of records) {
          if (typeof record?.id !== 'string' || !record.id) {
            skipped++;
            continue;
          }
          valid++;
        }
      }
      const note = reached_limit ? ` Stopped at ${DUMMY_MAX_PAGES} pages.` : '';
      return {
        status: YesNo.Yes,
        message: `${api.vendor_name}: ${valid} record(s) processed, ${skipped} skipped.${note}`,
      };
    } catch (error: any) {
      return {
        status: YesNo.No,
        message: `${error?.message ?? 'Unknown error.'} (after ${valid} record(s))`,
      };
    }
  }
}
