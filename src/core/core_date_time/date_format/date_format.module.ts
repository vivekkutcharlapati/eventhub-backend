import { Global, Module } from '@nestjs/common';
import { DateFormatService } from './date_format.service';
import { DateFormatController } from './date_format.controller';
import { DateFormatCustomService } from './date_format_custom.service';

@Global()
@Module({
  controllers: [DateFormatController],
  providers: [DateFormatService, DateFormatCustomService],
  exports: [DateFormatService, DateFormatCustomService],
})
export class DateFormatModule {}
