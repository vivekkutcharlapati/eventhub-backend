import { Global, Module } from '@nestjs/common';
import { CoreStorageFileService } from './core_storage_file.service';
import { CoreStorageFileController } from './core_storage_file.controller';
import { CoreStorageFileCustomService } from './core_storage_file_custom.service';

@Global()
@Module({
  controllers: [CoreStorageFileController],
  providers: [CoreStorageFileService, CoreStorageFileCustomService],
  exports: [CoreStorageFileService, CoreStorageFileCustomService],
})
export class CoreStorageFileModule {}
