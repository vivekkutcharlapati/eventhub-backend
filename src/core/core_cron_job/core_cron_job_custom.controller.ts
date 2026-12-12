import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AuthTokenGuard } from 'src/core/core_auth/strategy/auth.guard';
import { ExecutionStatus, RunType, YesNo } from 'src/core_document/EnumsDB';
import { GlobalZodValidationPipe } from 'src/core_global_utils/zod_utils/zod_validation.pipe';
import { BaseQuerySchema } from 'src/core_global_utils/zod_utils/zod_base_schema';
import {
  multi_select_optional,
  z_enum_array_optional,
} from 'src/core_global_utils/zod_utils/zod_schema_utils';
import {
  ApiSecurityRequired,
  ApiZodRequestBody,
  HEADER_KEYS,
} from 'src/core_global_utils/swagger_utils/swagger_utils';
import { CoreCronJobCustomService } from './core_cron_job_custom.service';

// Monitor / History Query
export const CronMonitorQuerySchema = BaseQuerySchema.extend({
  is_enabled: z_enum_array_optional('Is Enabled', YesNo),
  run_type: z_enum_array_optional('Run Type', RunType),
  execution_status: z_enum_array_optional('Execution Status', ExecutionStatus),
});
export type CronMonitorQueryDTO = z.infer<typeof CronMonitorQuerySchema>;

// CronJobLog Query
export const CronJobLogQuerySchema = BaseQuerySchema.extend({
  // Relations - Parent
  cron_job_ids: multi_select_optional('CronJobList'),

  // Enums
  run_type: z_enum_array_optional('Run Type', RunType),
  execution_status: z_enum_array_optional('Execution Status', ExecutionStatus),
  is_latest_run: z_enum_array_optional('Is Latest Run', YesNo),
});
export type CronJobLogQueryDTO = z.infer<typeof CronJobLogQuerySchema>;

@Controller('core_cron_job_custom')
@ApiTags('core_cron_job_custom')
@UseGuards(
  AuthGuard('api-key'),
  AuthGuard('user_id'),
  AuthGuard('user_type'),
  AuthTokenGuard,
)
@ApiSecurityRequired(
  HEADER_KEYS.API_KEY,
  HEADER_KEYS.USER_ID,
  HEADER_KEYS.USER_TYPE,
  HEADER_KEYS.AUTHORIZATION,
)
export class CoreCronJobCustomController {
  constructor(private readonly _service: CoreCronJobCustomService) {}

  // CronJob APIs
  @Get('cron_job_run_now/:cron_name')
  @ApiParam({ name: 'cron_name', type: 'string' })
  cron_job_run_now(@Param('cron_name') cron_name: string) {
    return this._service.cron_job_run_now(cron_name);
  }

  @Get('cron_job_enable/:cron_name')
  @ApiParam({ name: 'cron_name', type: 'string' })
  cron_job_enable(@Param('cron_name') cron_name: string) {
    return this._service.cron_job_enable(cron_name);
  }

  @Get('cron_job_disable/:cron_name')
  @ApiParam({ name: 'cron_name', type: 'string' })
  cron_job_disable(@Param('cron_name') cron_name: string) {
    return this._service.cron_job_disable(cron_name);
  }

  @Get('cron_jobs_reset')
  cron_jobs_reset() {
    return this._service.cron_jobs_reset();
  }

  // CronJobLog APIs
  @Post('cron_job_log/search')
  @ApiZodRequestBody('CronJobLogQuery', CronJobLogQuerySchema)
  cron_job_log(
    @Body(new GlobalZodValidationPipe(CronJobLogQuerySchema))
    query: CronJobLogQueryDTO,
  ) {
    return this._service.cron_job_log(query);
  }
}
