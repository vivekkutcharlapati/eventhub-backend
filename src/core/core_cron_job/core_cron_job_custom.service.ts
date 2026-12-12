import {
  forwardRef,
  Inject,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { CronJob } from 'cron';
import { CronExpressionParser } from 'cron-parser';
import type { CronJobList, Prisma } from '@prisma/client';
import { ExecutionStatus, RunType, YesNo } from 'src/core_document/EnumsDB';
import { PrismaPostgreDBService } from 'src/core/core_database_connection/prisma_postgre_db.service';
import { getTableMeta } from 'src/core_table/table_config';
import {
  buildIn,
  addPrefix,
  search,
  validate_find_query,
  build_find_query,
  execute_find_query,
  process_query_result,
} from 'src/core_global_utils/prisma_utils/prisma_find_utils';
import {
  FBR,
  SBR,
  simpleBR,
  pageFBR,
  errorFBR,
} from 'src/core_global_utils/response_utils/response_utils';
import {
  convertSecondsTo_HH_MM_SS,
  getDurationSeconds,
  DB_D,
  DB_DT,
  formatDT,
} from 'src/core_global_utils/date_utils/date_utils';
import type { CronJobLogQueryDTO } from './core_cron_job_custom.controller';
import { APP_NAME, JOBS } from './jobs';
import { DateFormatCustomService } from '../core_date_time/date_format/date_format_custom.service';
import { TimeZoneCustomService } from '../core_date_time/time_zone/time_zone_custom.service';

// Table Declarations
const CronJobList_name = 'CronJobList';
const CronJobList_meta = getTableMeta(CronJobList_name);
export const CronJobList_SF = CronJobList_meta.search_list;

const CronJobLog_name = 'CronJobLog';
const CronJobLog_meta = getTableMeta(CronJobLog_name);
export const CronJobLog_SF = CronJobLog_meta.search_list;
const CronJobLog_search = [
  ...addPrefix('P_CronJobList', CronJobList_SF),
  ...CronJobLog_SF,
];

@Injectable()
export class CoreCronJobCustomService implements OnModuleInit {
  private readonly logger = new Logger(CoreCronJobCustomService.name);
  private jobs_map = new Map<string, CronJobList>();
  private reset_running = false;
  private readonly firing = new Set<string>();

  constructor(
    private readonly prisma: PrismaPostgreDBService,
    @Inject(forwardRef(() => DateFormatCustomService))
    private readonly _format: DateFormatCustomService,
    @Inject(forwardRef(() => TimeZoneCustomService))
    private readonly _time_zone: TimeZoneCustomService,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // CronJob APIs
  async cron_job_run_now(cron_name: string): Promise<SBR> {
    try {
      const job = await this.prisma.cronJobList.findFirst({
        where: { app_name: APP_NAME, cron_name },
      });
      if (!job) return simpleBR(false, 'Job not found');

      const fired = await this.fireJob(job, RunType.MANUAL);
      return simpleBR(
        fired,
        fired
          ? 'Manual job fired'
          : 'Cron execution is disabled or job is firing',
      );
    } catch (error) {
      return this.failure('Manual job failed', error);
    }
  }

  async cron_job_enable(cron_name: string): Promise<SBR> {
    try {
      const key = `${APP_NAME}:${cron_name}`;
      const meta = this.jobs_map.get(key);
      if (!meta) return simpleBR(false, 'Job not found');
      if (meta.is_enabled === YesNo.Yes)
        return simpleBR(false, 'Job already enabled');

      const job = this.schedulerRegistry.getCronJob(cron_name);
      const next_run_date_time = this.getNextRun(meta.cron_expression);
      await this.prisma.cronJobList.update({
        where: { cron_job_id: meta.cron_job_id },
        data: {
          is_enabled: YesNo.Yes,
          execution_status: ExecutionStatus.REGISTERED,
          next_run_date_time,
        },
      });

      job.start();
      meta.is_enabled = YesNo.Yes;
      meta.next_run_date_time = next_run_date_time;
      this.jobs_map.set(key, meta);
      return simpleBR(true, 'Job enabled');
    } catch (error) {
      return this.failure('Job enable failed', error);
    }
  }

  async cron_job_disable(cron_name: string): Promise<SBR> {
    try {
      const key = `${APP_NAME}:${cron_name}`;
      const meta = this.jobs_map.get(key);
      if (!meta) return simpleBR(false, 'Job not found');
      if (meta.is_enabled === YesNo.No)
        return simpleBR(false, 'Job already disabled');

      const job = this.schedulerRegistry.getCronJob(cron_name);
      await this.prisma.cronJobList.update({
        where: { cron_job_id: meta.cron_job_id },
        data: { is_enabled: YesNo.No, next_run_date_time: null },
      });

      await job.stop();
      meta.is_enabled = YesNo.No;
      meta.next_run_date_time = null;
      this.jobs_map.set(key, meta);
      return simpleBR(true, 'Job disabled');
    } catch (error) {
      return this.failure('Job disable failed', error);
    }
  }

  async cron_jobs_reset(): Promise<SBR> {
    if (this.reset_running) return simpleBR(false, 'Job reset already running');
    this.reset_running = true;
    try {
      await this.syncCronJobsWithDB();
      await this.registerJobs();
      return simpleBR(true, 'Reset Jobs Successful');
    } catch (error) {
      return this.failure('Reset Jobs Failed', error);
    } finally {
      this.reset_running = false;
    }
  }

  // CronJobLog Find
  async cron_job_log(dto: CronJobLogQueryDTO): Promise<FBR> {
    try {
      // Validate Query
      validate_find_query({ model: CronJobLog_name, dto });

      // Filters
      const where: Prisma.CronJobLogWhereInput = {
        // Relations - Parent
        ...buildIn('cron_job_id', dto.cron_job_ids),

        // Enums
        ...buildIn('execution_status', dto.execution_status ?? []),
        ...buildIn('run_type', dto.run_type ?? []),
        ...buildIn('is_latest_run', dto.is_latest_run ?? []),
        ...buildIn('status', dto.status ?? []),

        // Search
        ...search(CronJobLog_search, dto.search ?? ''),
      };

      // Execute Query
      const query = build_find_query({
        model: CronJobLog_name,
        dto,
        service_where: where,
      });
      const { data, total_count, take, skip, page_index } =
        await execute_find_query({ prisma: this.prisma, query });

      // Process Result
      const [formats, timeZone] = await Promise.all([
        this._format.date_format_all(dto.date_format_id ?? ''),
        this._time_zone.getTimeZoneIdentifier(dto.time_zone_id ?? ''),
      ]);
      const results = process_query_result({
        data,
        query,
        formats: { DB_D, DB_DT, DB_T: 'HH:mm:ss', ...formats },
        timeZone,
        formatDT,
      });
      results.forEach((row, index) => {
        if (
          Object.prototype.hasOwnProperty.call(row, 'start_date_time') &&
          Object.prototype.hasOwnProperty.call(row, 'end_date_time')
        ) {
          row.duration_f = convertSecondsTo_HH_MM_SS(
            getDurationSeconds(
              data[index].start_date_time,
              data[index].end_date_time,
            ),
          );
        }
      });

      return pageFBR(total_count, take, skip, page_index, results);
    } catch (error) {
      this.logger.error(this.error_message(error));
      return errorFBR(this.error_message(error));
    }
  }

  // Execution Status
  async cron_job_running(cron_name: string): Promise<SBR> {
    return this.update_execution(cron_name, {
      execution_status: ExecutionStatus.RUNNING,
      start_date_time: new Date(),
    });
  }

  async cron_job_success(
    cron_name: string,
    success_details: string = '',
    error_details: string = '',
  ): Promise<SBR> {
    return this.update_execution(cron_name, {
      execution_status: ExecutionStatus.SUCCESS,
      end_date_time: new Date(),
      success_details,
      error_details,
    });
  }

  async cron_job_failed(
    cron_name: string,
    error_details: string,
  ): Promise<SBR> {
    return this.update_execution(cron_name, {
      execution_status: ExecutionStatus.FAILED,
      end_date_time: new Date(),
      error_details,
    });
  }

  private async update_execution(
    cron_name: string,
    data: Prisma.CronJobLogUpdateManyMutationInput,
  ): Promise<SBR> {
    try {
      const job = await this.prisma.cronJobList.findFirst({
        where: { app_name: APP_NAME, cron_name },
      });
      if (!job) return simpleBR(false, 'Job not found');

      await this.prisma.$transaction(async (tx) => {
        await tx.cronJobList.update({
          where: { cron_job_id: job.cron_job_id },
          data,
        });
        await tx.cronJobLog.updateMany({
          where: { cron_job_id: job.cron_job_id, is_latest_run: YesNo.Yes },
          data,
        });
      });
      return simpleBR(true, 'Successful');
    } catch (error) {
      return this.failure('Failed', error);
    }
  }

  // Scheduler Helpers
  async onModuleInit(): Promise<void> {
    // Preserve manual initialization through cron_jobs_reset.
  }

  private getNextRun(cron_expression: string): Date {
    return CronExpressionParser.parse(cron_expression).next().toDate();
  }

  private async syncCronJobsWithDB(): Promise<void> {
    const jobs = JOBS.filter((job) => job.app_name === APP_NAME);
    const names = new Set<string>();
    for (const job of jobs) {
      if (names.has(job.cron_name))
        throw new Error('Duplicate cron name: ' + job.cron_name);
      names.add(job.cron_name);
      this.getNextRun(job.cron_expression);
      new CronJob(job.cron_expression, () => undefined);
    }

    const dbJobs = await this.prisma.cronJobList.findMany({
      where: { app_name: APP_NAME },
    });
    const dbMap = new Map(dbJobs.map((job) => [job.cron_name, job]));

    // Insert / Update
    for (const job of jobs) {
      const existing = dbMap.get(job.cron_name);
      const details = {
        category_name: job.category_name,
        sub_category_name: job.sub_category_name,
        job_name: job.job_name,
        job_description: job.job_description,
        cron_expression: job.cron_expression,
        cron_expression_description: job.cron_expression_description,
        next_run_date_time:
          existing?.is_enabled === YesNo.No
            ? null
            : this.getNextRun(job.cron_expression),
      };
      if (existing) {
        await this.prisma.cronJobList.update({
          where: { cron_job_id: existing.cron_job_id },
          data: details,
        });
      } else {
        await this.prisma.cronJobList.create({
          data: {
            ...details,
            app_name: APP_NAME,
            cron_name: job.cron_name,
            is_enabled: YesNo.Yes,
            run_type: RunType.SCHEDULED,
            execution_status: ExecutionStatus.REGISTERED,
          },
        });
      }
    }

    // Delete Removed
    for (const job of dbJobs) {
      if (names.has(job.cron_name)) continue;
      await this.prisma.$transaction(async (tx) => {
        await tx.cronJobLog.deleteMany({
          where: { cron_job_id: job.cron_job_id },
        });
        await tx.cronJobList.delete({
          where: { cron_job_id: job.cron_job_id },
        });
      });
    }
  }

  private async registerJobs(): Promise<void> {
    const jobs = await this.prisma.cronJobList.findMany({
      where: { app_name: APP_NAME },
    });
    const tasks = jobs.map((job) => ({
      job,
      task: new CronJob(job.cron_expression, async () => {
        try {
          await this.fireJob(job, RunType.SCHEDULED);
        } catch (error) {
          this.logger.error(this.error_message(error));
        }
      }),
    }));

    // Clear Managed Registrations
    for (const job of this.jobs_map.values()) {
      if (this.schedulerRegistry.doesExist('cron', job.cron_name))
        this.schedulerRegistry.deleteCronJob(job.cron_name);
    }
    this.jobs_map.clear();

    // Register Jobs
    for (const { job, task } of tasks) {
      const next_run_date_time =
        job.is_enabled === YesNo.Yes
          ? this.getNextRun(job.cron_expression)
          : null;
      await this.prisma.cronJobList.update({
        where: { cron_job_id: job.cron_job_id },
        data: {
          execution_status: ExecutionStatus.REGISTERED,
          run_type: RunType.SCHEDULED,
          next_run_date_time,
          error_details: '',
          success_details: '',
        },
      });
      this.schedulerRegistry.addCronJob(job.cron_name, task);
      this.jobs_map.set(`${APP_NAME}:${job.cron_name}`, job);
      if (job.is_enabled === YesNo.Yes) task.start();
    }
  }

  private async fireJob(
    dbJob: CronJobList,
    run_type: RunType,
  ): Promise<boolean> {
    if (
      process.env.IS_CRON_JOBS_RUNS !== YesNo.Yes ||
      this.firing.has(dbJob.cron_job_id)
    )
      return false;
    this.firing.add(dbJob.cron_job_id);
    try {
      const next_run_date_time =
        dbJob.is_enabled === YesNo.Yes
          ? this.getNextRun(dbJob.cron_expression)
          : null;

      // Record Execution
      await this.prisma.$transaction(async (tx) => {
        await tx.cronJobList.update({
          where: { cron_job_id: dbJob.cron_job_id },
          data: {
            next_run_date_time,
            run_type,
            execution_status: ExecutionStatus.FIRED,
            start_date_time: null,
            end_date_time: null,
            error_details: '',
            success_details: '',
          },
        });
        await tx.cronJobLog.updateMany({
          where: { cron_job_id: dbJob.cron_job_id },
          data: { is_latest_run: YesNo.No },
        });
        await tx.cronJobLog.create({
          data: {
            app_name: dbJob.app_name,
            cron_name: dbJob.cron_name,
            is_latest_run: YesNo.Yes,
            run_type,
            execution_status: ExecutionStatus.FIRED,
            P_CronJobList: { connect: { cron_job_id: dbJob.cron_job_id } },
          },
        });
      });

      // Dispatch Event
      this.eventEmitter.emit(dbJob.cron_name + '.start');
      return true;
    } finally {
      this.firing.delete(dbJob.cron_job_id);
    }
  }

  // Cron Cleanup
  @OnEvent('delete_all_cron_job_log_data.start')
  async delete_all_cron_job_log_data(): Promise<void> {
    const cron_name = 'delete_all_cron_job_log_data';
    await this.cron_job_running(cron_name);
    try {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 62);
      const result = await this.prisma.cronJobLog.deleteMany({
        where: { app_name: APP_NAME, added_date_time: { lt: cutoff } },
      });
      await this.cron_job_success(
        cron_name,
        `CRON CLEANUP → Deleted ${result.count} CronJobLog records`,
      );
    } catch (error) {
      const result = await this.cron_job_failed(
        cron_name,
        this.error_message(error),
      );
      if (result.status) this.logger.error(this.error_message(error));
    }
  }

  // Response Methods
  private error_message(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown cron job error';
  }

  private failure(message: string, error: unknown): SBR {
    this.logger.error(this.error_message(error));
    return simpleBR(false, message);
  }
}
