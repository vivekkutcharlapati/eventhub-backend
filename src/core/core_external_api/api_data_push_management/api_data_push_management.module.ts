import { Module } from '@nestjs/common';
import { ApiDataPushManagementService } from './api_data_push_management.service';
import { ApiDataPushManagementController } from './api_data_push_management.controller';
import { ApiDataPushManagementCustomController } from './api_data_push_management_custom.controller';
import { ApiDataPushManagementCustomService } from './api_data_push_management_custom.service';

@Module({
  controllers: [
    ApiDataPushManagementController,
    ApiDataPushManagementCustomController,
  ],
  providers: [ApiDataPushManagementService, ApiDataPushManagementCustomService],
})
export class ApiDataPushManagementModule {}
