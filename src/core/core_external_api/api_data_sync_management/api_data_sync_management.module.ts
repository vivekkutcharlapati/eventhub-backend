import { Module } from '@nestjs/common';
import { ApiDataSyncManagementService } from './api_data_sync_management.service';
import { ApiDataSyncManagementController } from './api_data_sync_management.controller';
import { ApiDataSyncManagementCustomController } from './api_data_sync_management_custom.controller';
import { ApiDataSyncManagementCustomService } from './api_data_sync_management_custom.service';

@Module({
  controllers: [
    ApiDataSyncManagementController,
    ApiDataSyncManagementCustomController,
  ],
  providers: [ApiDataSyncManagementService, ApiDataSyncManagementCustomService],
})
export class ApiDataSyncManagementModule {}
