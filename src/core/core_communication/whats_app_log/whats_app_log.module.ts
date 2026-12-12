import { Module } from '@nestjs/common';
import { WhatsAppLogService } from './whats_app_log.service';
import { WhatsAppLogController } from './whats_app_log.controller';

@Module({
  controllers: [WhatsAppLogController],
  providers: [WhatsAppLogService],
})
export class WhatsAppLogModule {}
