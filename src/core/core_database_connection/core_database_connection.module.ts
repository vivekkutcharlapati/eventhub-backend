import { Global, Module } from '@nestjs/common';
import { PrismaPostgreDBService } from './prisma_postgre_db.service';

@Global()
@Module({
  providers: [PrismaPostgreDBService],
  exports: [PrismaPostgreDBService],
})
export class CoreDatabaseConnectionModule {}
