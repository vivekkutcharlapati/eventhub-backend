import { Module } from '@nestjs/common';
import { NotificationLogService } from './notification_log.service';
import { NotificationLogController } from './notification_log.controller';

@Module({
  controllers: [NotificationLogController],
  providers: [NotificationLogService],
})
export class NotificationLogModule {}
