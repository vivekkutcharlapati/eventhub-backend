import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { CoreHealthController } from './core_health.controller';
import { CoreHealthService } from './core_health.service';

import { SystemService } from './system/system.service';
import { RpmService } from './rpm/rpm.service';
import { PostgresHealthService } from './postgres/postgres.service';
import { CoreHealthCustomService } from './core_health_custom.service';
import { CoreHealthCustomController } from './core_health_custom.controller';

@Module({
  imports: [TerminusModule],
  controllers: [CoreHealthController, CoreHealthCustomController],
  providers: [
    CoreHealthService,
    SystemService,
    RpmService,
    PostgresHealthService,
    CoreHealthCustomService,
  ],
  exports: [],
})
export class CoreHealthModule {}
