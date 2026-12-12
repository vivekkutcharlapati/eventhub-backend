import { Global, Module } from '@nestjs/common';
import { CoreWebsiteController } from './core_website.controller';
import { CoreWebsiteService } from './core_website.service';

@Global()
@Module({
  controllers: [CoreWebsiteController],
  providers: [CoreWebsiteService],
  exports: [CoreWebsiteService],
})
export class CoreWebsiteModule {}
