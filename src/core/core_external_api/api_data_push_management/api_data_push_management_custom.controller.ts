import { Body, Controller, Get, Post } from '@nestjs/common';
import { z } from 'zod';
import { z_date_mandatory } from 'src/core_global_utils/zod_utils/zod_schema_utils';
import { GlobalZodValidationPipe } from 'src/core_global_utils/zod_utils/zod_validation.pipe';
import { ApiDataPushManagementCustomService } from './api_data_push_management_custom.service';

// Report Schema
export const ExternalApiPushReportSchema = z.object({
  date: z_date_mandatory('Date'),
});
export type ExternalApiPushReportDTO = z.infer<
  typeof ExternalApiPushReportSchema
>;

@Controller('external_api_push')
export class ApiDataPushManagementCustomController {
  constructor(private readonly _service: ApiDataPushManagementCustomService) {}

  // Daily Report
  @Post('report/daily')
  get_external_api_push_daily(
    @Body(new GlobalZodValidationPipe(ExternalApiPushReportSchema))
    dto: ExternalApiPushReportDTO,
  ) {
    return this._service.get_external_api_push_daily(dto);
  }

  // Monthly Report
  @Post('report/monthly')
  get_external_api_push_monthly(
    @Body(new GlobalZodValidationPipe(ExternalApiPushReportSchema))
    dto: ExternalApiPushReportDTO,
  ) {
    return this._service.get_external_api_push_monthly(dto);
  }

  // Reset Cache
  @Get('reset_cache')
  reset_cache() {
    return this._service.reset_cache();
  }
}
