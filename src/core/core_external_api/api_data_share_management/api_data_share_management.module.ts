import { Module } from '@nestjs/common';
import { ApiDataShareManagementService } from './api_data_share_management.service';
import { ApiDataShareManagementController } from './api_data_share_management.controller';
import { ApiDataShareManagementCustomService } from './api_data_share_management_custom.service';

@Module({
  controllers: [ApiDataShareManagementController],
  providers: [
    ApiDataShareManagementService,
    ApiDataShareManagementCustomService,
  ],
  exports: [ApiDataShareManagementService, ApiDataShareManagementCustomService],
})
export class ApiDataShareManagementModule {}
