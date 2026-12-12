import { Module } from '@nestjs/common';
import { MailLogModule } from './mail_log/mail_log.module';
import { SMSLogModule } from './sms_log/sms_log.module';
import { WhatsAppLogModule } from './whats_app_log/whats_app_log.module';
import { NotificationLogModule } from './notification_log/notification_log.module';
import { RouterModule } from '@nestjs/core';

@Module({
  imports: [
    MailLogModule,
    RouterModule.register([
      { path: 'core_communication', module: MailLogModule },
    ]),
    SMSLogModule,
    RouterModule.register([
      { path: 'core_communication', module: SMSLogModule },
    ]),
    WhatsAppLogModule,
    RouterModule.register([
      { path: 'core_communication', module: WhatsAppLogModule },
    ]),
    NotificationLogModule,
    RouterModule.register([
      { path: 'core_communication', module: NotificationLogModule },
    ]),
  ],
})
export class CoreCommunicationModule {}
