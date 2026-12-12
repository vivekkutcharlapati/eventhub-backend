import { Module } from '@nestjs/common';
import { MailLogService } from './mail_log.service';
import { MailLogController } from './mail_log.controller';
import { MailLogCustomService } from './mail_log_custom.service';
import { MailLogCustomController } from './mail_log_custom.controller';

@Module({
  controllers: [MailLogController, MailLogCustomController],
  providers: [MailLogService, MailLogCustomService],
  exports: [MailLogService, MailLogCustomService],
})
export class MailLogModule {}
