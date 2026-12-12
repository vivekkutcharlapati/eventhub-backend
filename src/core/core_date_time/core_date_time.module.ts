import { Module } from '@nestjs/common';
import { TimeZoneModule } from './time_zone/time_zone.module';
import { DateFormatModule } from './date_format/date_format.module';
import { RouterModule } from '@nestjs/core';

@Module({
  imports: [
    TimeZoneModule,
    RouterModule.register([{ path: 'core_date_time', module: TimeZoneModule }]),
    DateFormatModule,
    RouterModule.register([
      { path: 'core_date_time', module: DateFormatModule },
    ]),
  ],
})
export class CoreDateTimeModule {}
