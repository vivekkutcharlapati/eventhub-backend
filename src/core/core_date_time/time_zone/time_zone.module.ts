import { Global, Module } from '@nestjs/common';
import { TimeZoneService } from './time_zone.service';
import { TimeZoneController } from './time_zone.controller';
import { TimeZoneCustomService } from './time_zone_custom.service';

@Global()
@Module({
  controllers: [TimeZoneController],
  providers: [TimeZoneService, TimeZoneCustomService],
  exports: [TimeZoneService, TimeZoneCustomService],
})
export class TimeZoneModule {}
