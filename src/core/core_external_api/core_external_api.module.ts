import { Global, Module } from '@nestjs/common';
import { ApiDataShareManagementModule } from './api_data_share_management/api_data_share_management.module';
import { ApiDataPushManagementModule } from './api_data_push_management/api_data_push_management.module';
import { ApiDataSyncManagementModule } from './api_data_sync_management/api_data_sync_management.module';
import { RouterModule } from '@nestjs/core';

@Global()
@Module({
  imports: [
    ApiDataShareManagementModule,
    RouterModule.register([
      { path: 'core_external_api', module: ApiDataShareManagementModule },
    ]),
    ApiDataPushManagementModule,
    RouterModule.register([
      { path: 'core_external_api', module: ApiDataPushManagementModule },
    ]),
    ApiDataSyncManagementModule,
    RouterModule.register([
      { path: 'core_external_api', module: ApiDataSyncManagementModule },
    ]),
  ],
})
export class CoreExternalAPIModule {}
