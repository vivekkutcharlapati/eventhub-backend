import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { z } from 'zod';
import { z_date_mandatory } from 'src/core_global_utils/zod_utils/zod_schema_utils';
import { GlobalZodValidationPipe } from 'src/core_global_utils/zod_utils/zod_validation.pipe';
import { ApiDataShareManagementCustomService } from './api_data_share_management_custom.service';

// Report Schema
export const ExternalApiShareReportSchema = z.object({
  date: z_date_mandatory('Date'),
});
export type ExternalApiShareReportDTO = z.infer<
  typeof ExternalApiShareReportSchema
>;

@Controller('external_api')
export class ApiDataShareManagementCustomController {
  constructor(private readonly _service: ApiDataShareManagementCustomService) {}

  // Daily Report
  @Post('report/daily')
  get_external_apis_daily(
    @Body(new GlobalZodValidationPipe(ExternalApiShareReportSchema))
    dto: ExternalApiShareReportDTO,
  ) {
    return this._service.get_external_apis_daily(dto);
  }

  // Monthly Report
  @Post('report/monthly')
  get_external_apis_monthly(
    @Body(new GlobalZodValidationPipe(ExternalApiShareReportSchema))
    dto: ExternalApiShareReportDTO,
  ) {
    return this._service.get_external_apis_monthly(dto);
  }

  // Reset Cache
  @Get('reset_cache')
  reset_cache() {
    return this._service.reset_cache();
  }

  // Share APIs
  @Get('dummy_ping_data_share')
  dummy_ping_data_share(@Req() req: any) {
    return this._service.dummy_ping_data_share(req);
  }
}
