import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RedisModule } from '@nestjs-modules/ioredis';
import { CoreDatabaseConnectionModule } from './core/core_database_connection/core_database_connection.module';
import { CoreAuthModule } from './core/core_auth/core_auth.module';
import { CoreWebsiteModule } from './core/core_website/core_website.module';
import { MailerModule } from '@nestjs-modules/mailer';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule } from '@nestjs/config';
import { CoreCronJobModule } from './core/core_cron_job/core_cron_job.module';
import { CoreSocketModule } from './core/core_socket/core_socket.module';
import { CoreExternalAPIModule } from './core/core_external_api/core_external_api.module';
import { CoreHealthModule } from './core/core_health/core_health.module';
import { CoreDateTimeModule } from './core/core_date_time/core_date_time.module';
import { CoreStorageFileModule } from './core/core_storage_file/core_storage_file.module';
import { CoreCommunicationModule } from './core/core_communication/core_communication.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: '.env',
      isGlobal: true,
    }),
    MailerModule.forRoot({
      transport: {
        service: 'gmail',
        auth: {
          user: 'amith.varma2000@gmail.com',
          pass: 'sejs mzio mznz mjys',
        },
      },
      defaults: {
        from: '"Amith Varma" <amith.varma2000@gmail.com>',
      },
    }),
    RedisModule.forRoot({
      type: 'single',
      url: 'redis://127.0.0.1:6379',
      options: {
        password: process.env.REDIS_PASSWORD,
      },
    }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),

    CoreAuthModule,
    CoreCommunicationModule,
    CoreCronJobModule,
    CoreDatabaseConnectionModule,
    CoreDateTimeModule,
    CoreExternalAPIModule,
    CoreHealthModule,
    CoreSocketModule,
    CoreStorageFileModule,
    CoreWebsiteModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
