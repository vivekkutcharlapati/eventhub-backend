import { Module } from '@nestjs/common';
import { SMSLogService } from './sms_log.service';
import { SMSLogController } from './sms_log.controller';

@Module({
  controllers: [SMSLogController],
  providers: [SMSLogService],
  exports: [SMSLogService],
})
export class SMSLogModule {}
