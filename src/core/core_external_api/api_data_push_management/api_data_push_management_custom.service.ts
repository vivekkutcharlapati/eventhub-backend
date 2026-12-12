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
import { ApiDataPushManagement, Status, YesNo } from '@prisma/client';
import { PrismaPostgreDBService } from 'src/core/core_database_connection/prisma_postgre_db.service';
import {
  FBR,
  errorFBR,
  pageFBR,
} from 'src/core_global_utils/response_utils/response_utils';
import { d_int } from 'src/core_global_utils/zod_utils/zod_data_utils';
import {
  clear_redis_all,
  redis_save_json,
} from 'src/core_global_utils/redis_utils/redis_utils';
import { CoreCronJobCustomService } from 'src/core/core_cron_job/core_cron_job_custom.service';
import type { ExternalApiPushReportDTO } from './api_data_push_management_custom.controller';

// Cache Keys
const cache_key_api_push = `${process.env.REDIS_CACHE_KEY}_api_push_m_`;
const cache_key_push_lock = `${process.env.REDIS_CACHE_KEY}_api_push_lock_`;
const INTERVAL_PREFIX = 'api_data_push_';
const MIN_FREQUENCY_SECONDS = 5;
export type PushHandler = (api: ApiDataPushManagement) => Promise<unknown>;
@Injectable()
export class ApiDataPushManagementCustomService implements OnModuleInit {
  private readonly logger = new Logger(ApiDataPushManagementCustomService.name);
  private readonly running = new Set<string>();
  private readonly locks = new Map<string, RedisJobLock>();
  private resync_running: Promise<void> | null = null;
  private readonly handlers = new Map<string, PushHandler>([
    ['dummy_heartbeat_push', (api) => this.dummy_heartbeat_push(api)],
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
  @OnEvent('cache.reset.api_data_push_management')
  async reset_cache() {
    try {
      await clear_redis_all(this.redis, cache_key_api_push, '');
      const task = (this.resync_running ?? Promise.resolve())
        .catch(() => undefined)
        .then(() => this.resync_all_push_jobs());
      this.resync_running = task;
      try {
        await task;
      } finally {
        if (this.resync_running === task) this.resync_running = null;
      }
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'Push cache reset failed.',
      );
    }
  }

  // Reports
  async get_external_api_push_daily(
    dto: ExternalApiPushReportDTO,
  ): Promise<FBR> {
    try {
      const { start, end } = this.getDailyRangeFromDate(dto.date);
      return this.get_external_api_push_stats_between(start, end);
    } catch (error: any) {
      return errorFBR(error?.message);
    }
  }

  async get_external_api_push_monthly(
    dto: ExternalApiPushReportDTO,
  ): Promise<FBR> {
    try {
      const { start, end } = this.getMonthlyRangeFromDate(dto.date);
      return this.get_external_api_push_stats_between(start, end);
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

  private async get_external_api_push_stats_between(
    start: Date,
    end: Date,
  ): Promise<FBR> {
    try {
      const allApis = await this.prisma.apiDataPushManagement.findMany({
        where: { status: Status.Active },
        select: {
          api_name: true,
          vendor_name: true,
        },
      });
      if (!allApis || allApis.length === 0) {
        return pageFBR(0, 0, 0, 0, []);
      }
      const rows = await this.prisma.apiDataPushHitLog.groupBy({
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
  private async get_push_api_details(
    api_data_push_id: string,
  ): Promise<ApiDataPushManagement | null> {
    const key = cache_key_api_push + api_data_push_id;
    const cached = await this.redis.get(key);
    if (cached) {
      try {
        const row = JSON.parse(cached) as ApiDataPushManagement;
        if (row && row.api_data_push_id === api_data_push_id) return row;
      } catch {}
      await this.redis.del(key);
    }

    const row = await this.prisma.apiDataPushManagement.findUnique({
      where: { api_data_push_id },
    });
    if (!row) return null;
    await redis_save_json(this.redis, key, row);
    return row;
  }

  // Scheduling
  private async resync_all_push_jobs() {
    const rows = await this.prisma.apiDataPushManagement.findMany({
      where: { is_enabled: YesNo.Yes, status: Status.Active },
      select: {
        api_data_push_id: true,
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
      this.schedule_push_job(row.api_data_push_id, row.frequency_seconds);
      scheduled_count++;
    }
    this.logger.log(
      `Push job resync complete. Scheduled: ${scheduled_count}, Skipped (no handler): ${skipped_count}.`,
    );
  }

  private schedule_push_job(
    api_data_push_id: string,
    frequency_seconds: number,
  ) {
    const interval_name = INTERVAL_PREFIX + api_data_push_id;
    const seconds = Math.max(d_int(frequency_seconds), MIN_FREQUENCY_SECONDS);
    const ms = seconds * 1000;
    if (!Number.isSafeInteger(ms) || ms > 2147483647) {
      this.logger.warn('Job frequency exceeds the supported timer range.');
      return;
    }
    const interval = setInterval(() => {
      this.run_push_job(api_data_push_id).catch((error: any) => {
        this.logger.error(
          `Unhandled error in push job ${api_data_push_id}: ${error?.message}`,
        );
      });
    }, ms);
    this.scheduler.addInterval(interval_name, interval);
  }

  private unschedule_push_job(api_data_push_id: string) {
    const interval_name = INTERVAL_PREFIX + api_data_push_id;
    try {
      this.scheduler.deleteInterval(interval_name);
    } catch {}
  }

  // Push Runner
  private async run_push_job(api_data_push_id: string): Promise<void> {
    if (
      process.env.IS_CRON_JOBS_RUNS !== YesNo.Yes ||
      this.running.has(api_data_push_id)
    )
      return;
    this.running.add(api_data_push_id);
    try {
      const api = await this.get_push_api_details(api_data_push_id);
      if (
        !api ||
        api.is_enabled !== YesNo.Yes ||
        api.status !== Status.Active
      ) {
        this.unschedule_push_job(api_data_push_id);
        return;
      }
      const handler = this.handlers.get(api.api_name);
      if (!handler) {
        this.unschedule_push_job(api_data_push_id);
        return;
      }

      const lock = await this.acquire_push_lock(api_data_push_id);
      if (!lock) return;
      this.locks.set(api_data_push_id, lock);
      try {
        await handler(api);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unknown push error.';
        await this.push_failure(api, message);
      }
    } finally {
      await this.release_push_lock(api_data_push_id);
      this.running.delete(api_data_push_id);
    }
  }

  // Job Locks
  private async acquire_push_lock(
    api_data_push_id: string,
  ): Promise<RedisJobLock | null> {
    return redis_acquire_job_lock(
      this.redis,
      cache_key_push_lock + api_data_push_id,
    );
  }

  private async release_push_lock(api_data_push_id: string): Promise<void> {
    const lock = this.locks.get(api_data_push_id);
    this.locks.delete(api_data_push_id);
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
  async push_success(api: ApiDataPushManagement, message: string = 'Success.') {
    await this.finalize_push(api, YesNo.Yes, message);
  }

  async push_failure(api: ApiDataPushManagement, message: string) {
    await this.finalize_push(api, YesNo.No, message);
  }

  private async finalize_push(
    api: ApiDataPushManagement,
    run_status: YesNo,
    run_message: string,
  ) {
    const now = new Date();
    const message = run_message.slice(0, 500);
    await this.locks.get(api.api_data_push_id)?.assert_owned();
    await this.prisma.$transaction(async (tx) => {
      await tx.apiDataPushHitLog.create({
        data: {
          api_data_push_id: api.api_data_push_id,
          api_name: api.api_name,
          vendor_name: api.vendor_name,
          run_date_time: now,
          run_status,
          run_message: message,
        },
      });
      await tx.apiDataPushManagement.update({
        where: { api_data_push_id: api.api_data_push_id },
        data: {
          last_run_date_time: now,
          last_run_status: run_status,
          last_run_message: message,
        },
      });
    });
    try {
      await this.redis.del(cache_key_api_push + api.api_data_push_id);
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'Push cache refresh failed.',
      );
    }
  }

  // Log Cleanup
  @OnEvent('delete_all_external_api_push_log_data_before_3_months.start')
  async delete_all_external_api_push_log_data_before_3_months() {
    await this._cron.cron_job_running(
      'delete_all_external_api_push_log_data_before_3_months',
    );
    const THREE_MONTHS_AGO = new Date();
    THREE_MONTHS_AGO.setDate(THREE_MONTHS_AGO.getDate() - 90);
    try {
      const result = await this.prisma.apiDataPushHitLog.deleteMany({
        where: {
          added_date_time: {
            lt: THREE_MONTHS_AGO,
          },
        },
      });
      await this._cron.cron_job_success(
        'delete_all_external_api_push_log_data_before_3_months',
        `External API Push Log CLEANUP → Deleted ${result.count} ApiDataPushHitLog records older than 3 Months`,
      );
    } catch (error: any) {
      await this._cron.cron_job_failed(
        'delete_all_external_api_push_log_data_before_3_months',
        error?.message,
      );
    }
  }

  // Push Handlers
  private async dummy_heartbeat_push(api: ApiDataPushManagement) {
    try {
      const url = process.env.DUMMY_PUSH_URL;
      if (!url) {
        return this.push_failure(api, 'DUMMY_PUSH_URL is not configured.');
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_name: api.api_name,
          sent_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) return this.push_failure(api, `HTTP ${res.status}`);
      return this.push_success(api, 'Heartbeat sent.');
    } catch (error: any) {
      return this.push_failure(api, error?.message ?? 'Unknown error.');
    }
  }
}
