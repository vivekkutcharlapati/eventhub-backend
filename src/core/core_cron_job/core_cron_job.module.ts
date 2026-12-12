import { Global, Module } from '@nestjs/common';
import { CoreCronJobController } from './core_cron_job.controller';
import { CoreCronJobService } from './core_cron_job.service';
import { CoreCronJobCustomService } from './core_cron_job_custom.service';

@Global()
@Module({
  controllers: [CoreCronJobController],
  providers: [CoreCronJobService, CoreCronJobCustomService],
  exports: [CoreCronJobService, CoreCronJobCustomService],
})
export class CoreCronJobModule {}
