import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  BadRequestException,
} from '@nestjs/common';
import { z } from 'zod';
import { z_date_mandatory } from 'src/core_global_utils/zod_utils/zod_schema_utils';
import { GlobalZodValidationPipe } from 'src/core_global_utils/zod_utils/zod_validation.pipe';
import { ApiDataSyncManagementCustomService } from './api_data_sync_management_custom.service';
import { isValidUUID } from 'src/core_global_utils/common_utils/common_utils';

// Report Schema
export const ExternalApiSyncReportSchema = z.object({
  date: z_date_mandatory('Date'),
});
export type ExternalApiSyncReportDTO = z.infer<
  typeof ExternalApiSyncReportSchema
>;

@Controller('external_api_sync')
export class ApiDataSyncManagementCustomController {
  constructor(private readonly _service: ApiDataSyncManagementCustomService) {}

  // Daily Report
  @Post('report/daily')
  get_external_apis_daily(
    @Body(new GlobalZodValidationPipe(ExternalApiSyncReportSchema))
    dto: ExternalApiSyncReportDTO,
  ) {
    return this._service.get_external_apis_daily(dto);
  }

  // Monthly Report
  @Post('report/monthly')
  get_external_apis_monthly(
    @Body(new GlobalZodValidationPipe(ExternalApiSyncReportSchema))
    dto: ExternalApiSyncReportDTO,
  ) {
    return this._service.get_external_apis_monthly(dto);
  }

  // Reset Cache
  @Get('reset_cache')
  reset_cache() {
    return this._service.reset_cache();
  }

  // Sync Now
  @Post(':id/sync_now')
  sync_now(@Param('id') id: string) {
    if (!isValidUUID(id)) throw new BadRequestException('Invalid UUID format.');
    return this._service.sync_now(id);
  }
}
