import { redis_check_rate_limit } from 'src/core_global_utils/redis_utils/redis_external_api_utils';
import { get_report_date_range } from 'src/core_global_utils/date_utils/date_report_utils';
import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import {
  APIAuthType,
  ApiDataShareManagement,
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
import { clear_redis_all } from 'src/core_global_utils/redis_utils/redis_utils';
import { CoreCronJobCustomService } from 'src/core/core_cron_job/core_cron_job_custom.service';
import type { ExternalApiShareReportDTO } from './api_data_share_management_custom.controller';

// Cache Keys
const cache_key_api_share = `${process.env.REDIS_CACHE_KEY}_api_ds_m_`;
const cache_key_rate_limit = `${process.env.REDIS_CACHE_KEY}_api_ds_rl_`;
const API_DETAILS_CACHE_TTL_SECONDS = 60;
type ApiAllChecksResult = {
  status: boolean;
  message: string;
  api?: ApiDataShareManagement;
  matched_key?: string;
};
@Injectable()
export class ApiDataShareManagementCustomService {
  private readonly logger = new Logger(
    ApiDataShareManagementCustomService.name,
  );

  constructor(
    private readonly prisma: PrismaPostgreDBService,
    @InjectRedis() private readonly redis: Redis,
    @Inject(forwardRef(() => CoreCronJobCustomService))
    private readonly _cron: CoreCronJobCustomService,
  ) {}
  // Cache Reset
  @OnEvent('cache.reset.api_data_share_management')
  async reset_cache() {
    await clear_redis_all(this.redis, cache_key_api_share, '');
    await clear_redis_all(this.redis, cache_key_rate_limit, '');
  }

  // Reports
  async get_external_apis_daily(dto: ExternalApiShareReportDTO): Promise<FBR> {
    try {
      const { start, end } = this.getDailyRangeFromDate(dto.date);
      return this.get_external_api_stats_between(start, end);
    } catch (error: any) {
      return errorFBR(error?.message);
    }
  }

  async get_external_apis_monthly(
    dto: ExternalApiShareReportDTO,
  ): Promise<FBR> {
    try {
      const { start, end } = this.getMonthlyRangeFromDate(dto.date);
      return this.get_external_api_stats_between(start, end);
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

  private async get_external_api_stats_between(
    start: Date,
    end: Date,
  ): Promise<FBR> {
    try {
      const allApis = await this.prisma.apiDataShareManagement.findMany({
        where: { status: Status.Active },
        select: {
          api_name: true,
          vendor_name: true,
        },
      });
      if (!allApis || allApis.length === 0) {
        return pageFBR(0, 0, 0, 0, []);
      }
      const rows = await this.prisma.apiDataShareHitLog.groupBy({
        by: ['api_name', 'vendor_name', 'is_auth_success'],
        where: {
          request_date_time: {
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
        if (row.is_auth_success === YesNo.Yes) {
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
  private async get_api_details(
    api_name: string,
  ): Promise<ApiDataShareManagement | null> {
    const key = cache_key_api_share + api_name;
    const cached = await this.redis.get(key);
    if (cached) {
      try {
        const row = JSON.parse(cached) as ApiDataShareManagement;
        if (row && row.api_name === api_name && row.status === Status.Active)
          return row;
      } catch {}
      await this.redis.del(key);
    }

    const row = await this.prisma.apiDataShareManagement.findFirst({
      where: { api_name, status: Status.Active },
      orderBy: [{ added_date_time: 'asc' }, { api_data_share_id: 'asc' }],
    });
    if (!row) return null;
    await this.redis.set(
      key,
      JSON.stringify(row),
      'EX',
      API_DETAILS_CACHE_TTL_SECONDS,
    );
    return row;
  }

  private async create_hit_log_error(
    api_data_share_id: string,
    api_name: string,
    vendor_name: string,
    request_id: string,
    ip_address: string,
    user_agent: string,
    failed_message: string,
  ) {
    await this.prisma.apiDataShareHitLog.create({
      data: {
        api_data_share_id: api_data_share_id,
        api_name: api_name,
        vendor_name: vendor_name,
        request_id: request_id.slice(0, 100),
        ip_address: ip_address.slice(0, 100),
        user_agent: user_agent.slice(0, 500),
        failed_message: failed_message.slice(0, 1000),
        is_auth_success: YesNo.No,
      },
    });
  }

  private async create_hit_log_success(
    api_data_share_id: string,
    api_name: string,
    vendor_name: string,
    request_id: string,
    ip_address: string,
    user_agent: string,
  ) {
    await this.prisma.apiDataShareHitLog.create({
      data: {
        api_data_share_id: api_data_share_id,
        api_name: api_name,
        vendor_name: vendor_name,
        request_id: request_id.slice(0, 100),
        ip_address: ip_address.slice(0, 100),
        user_agent: user_agent.slice(0, 500),
        failed_message: '',
        is_auth_success: YesNo.Yes,
      },
    });
  }

  // Request Checks
  async api_all_checks(
    api_name: string,
    req: any,
  ): Promise<ApiAllChecksResult> {
    try {
      const request_id = this.getRequestId(req);
      const ip = this.getIp(req);
      const user_agent = (req?.headers?.['user-agent'] ?? '').toString();
      const api = await this.get_api_details(api_name);
      if (!api) {
        return { status: false, message: 'API not found.' };
      }
      if (api.is_enabled == YesNo.No) {
        await this.create_hit_log_error(
          api.api_data_share_id,
          api.api_name,
          api.vendor_name,
          request_id,
          ip,
          user_agent,
          'API is disabled.',
        );
        return { status: false, message: 'API is disabled.' };
      }
      if (!this.isIpAllowed(api.allowed_ips, ip)) {
        await this.create_hit_log_error(
          api.api_data_share_id,
          api.api_name,
          api.vendor_name,
          request_id,
          ip,
          user_agent,
          'IP not allowed.',
        );
        return { status: false, message: 'IP not allowed.' };
      }
      const auth_result = this.checkAuth(api, req);
      if (!auth_result.matched) {
        await this.create_hit_log_error(
          api.api_data_share_id,
          api.api_name,
          api.vendor_name,
          request_id,
          ip,
          user_agent,
          'Unauthorized.',
        );
        return { status: false, message: 'Unauthorized.' };
      }
      const rateOk = await this.checkRateLimit(
        api.api_name,
        auth_result.matched_key ?? '',
        api.rate_limit_rpm,
      );
      if (!rateOk) {
        await this.create_hit_log_error(
          api.api_data_share_id,
          api.api_name,
          api.vendor_name,
          request_id,
          ip,
          user_agent,
          'Rate Limit Exceeded.',
        );
        return { status: false, message: 'Rate Limit Exceeded.' };
      }
      await this.create_hit_log_success(
        api.api_data_share_id,
        api.api_name,
        api.vendor_name,
        request_id,
        ip,
        user_agent,
      );
      return {
        status: true,
        message: 'Success.',
        api,
        matched_key: auth_result.matched_key,
      };
    } catch (error) {
      this.logger.error(
        error instanceof Error ? error.message : 'API checks failed.',
      );
      return { status: false, message: 'API checks failed.' };
    }
  }

  // Request Details
  private getRequestId(req: any): string {
    const fromHeader = (
      req?.headers?.['x-request-id'] ??
      req?.headers?.['request-id'] ??
      ''
    )
      .toString()
      .trim();
    return fromHeader || randomUUID();
  }

  private getIp(req: any): string {
    const ip = String(req?.ip ?? req?.socket?.remoteAddress ?? '').trim();
    return ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  }

  private isIpAllowed(allowed_ips: string[], ip: string): boolean {
    if (!allowed_ips || allowed_ips.length === 0) return true;
    return allowed_ips.includes(ip);
  }

  // Authentication
  private checkAuth(
    api: ApiDataShareManagement,
    req: any,
  ): { matched: boolean; matched_key?: string } {
    if (api.auth_type === APIAuthType.API_KEY) {
      const header_key = (req?.headers?.['x-api-key'] ?? '').toString().trim();
      const query_key = (req?.query?.['X-API-KEY'] ?? '').toString().trim();
      const provided_key = header_key || query_key;
      if (!provided_key) {
        return { matched: false };
      }
      const valid_keys = api.api_keys ?? [];
      const matched_key = valid_keys.find((k) => k === provided_key);
      return matched_key ? { matched: true, matched_key } : { matched: false };
    }
    if (api.auth_type !== APIAuthType.BASIC_AUTH) return { matched: false };
    const authHeader = (req?.headers?.['authorization'] ?? '').toString();
    if (!/^Basic /i.test(authHeader)) {
      return { matched: false };
    }
    const base64 = authHeader.substring('Basic '.length).trim();
    let decoded = '';
    try {
      decoded = Buffer.from(base64, 'base64').toString('utf8');
    } catch {
      return { matched: false };
    }
    const idx = decoded.indexOf(':');
    if (idx === -1) {
      return { matched: false };
    }
    const provided_username = decoded.substring(0, idx);
    const provided_password = decoded.substring(idx + 1);
    const valid_usernames = api.usernames ?? [];
    const valid_passwords = api.passwords ?? [];
    for (let i = 0; i < valid_usernames.length; i++) {
      const username = valid_usernames[i];
      const password = valid_passwords[i];
      if (typeof password !== 'string') continue;
      if (!username) continue;
      if (username === provided_username && password === provided_password) {
        return { matched: true, matched_key: username };
      }
    }
    return { matched: false };
  }

  // Rate Limit
  private async checkRateLimit(
    api_name: string,
    matched_key: string,
    rpm: number,
  ): Promise<boolean> {
    return redis_check_rate_limit(
      this.redis,
      cache_key_rate_limit,
      api_name,
      matched_key,
      rpm,
    );
  }

  // Log Cleanup
  @OnEvent('delete_all_external_api_share_log_data_before_3_months.start')
  async delete_all_external_api_share_log_data_before_3_months() {
    await this._cron.cron_job_running(
      'delete_all_external_api_share_log_data_before_3_months',
    );
    const THREE_MONTHS_AGO = new Date();
    THREE_MONTHS_AGO.setDate(THREE_MONTHS_AGO.getDate() - 90);
    try {
      const result = await this.prisma.apiDataShareHitLog.deleteMany({
        where: {
          added_date_time: {
            lt: THREE_MONTHS_AGO,
          },
        },
      });
      await this._cron.cron_job_success(
        'delete_all_external_api_share_log_data_before_3_months',
        `External API Share Log CLEANUP → Deleted ${result.count} ApiDataShareHitLog records older than 3 Months`,
      );
    } catch (error: any) {
      await this._cron.cron_job_failed(
        'delete_all_external_api_share_log_data_before_3_months',
        error?.message,
      );
    }
  }

  // Share APIs
  async dummy_ping_data_share(req: any): Promise<FBR<any>> {
    const check = await this.api_all_checks('dummy_ping_data_share', req);
    if (check.status == false || !check.api) {
      return simpleCustomFBR(false, check.message);
    }
    return simpleCustomFBR(true, 'Data found.', {
      api_name: check.api.api_name,
      vendor_name: check.api.vendor_name,
      auth_type: check.api.auth_type,
      server_time: new Date().toISOString(),
    });
  }
}
