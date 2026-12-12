import { Injectable } from '@nestjs/common';
import { RpmService } from './rpm/rpm.service';
import { PostgresHealthService } from './postgres/postgres.service';
import { SystemService } from './system/system.service';
import { HealthResponse } from './terminus_types';
import { formatD, READ_DT } from 'src/core_global_utils/date_utils/date_utils';

@Injectable()
export class CoreHealthCustomService {
  constructor(
    private readonly systemService: SystemService,
    private readonly postgresHealth: PostgresHealthService,
    private readonly rpmService: RpmService,
  ) {}

  async getHealthDetails(): Promise<HealthResponse> {
    const [server, postgres] = await Promise.all([
      this.systemService.getServerHealth(),
      this.postgresHealth.check(),
    ]);

    const databases = [postgres];
    const degraded = databases.some((db) => db.status === 'down');

    return {
      status: degraded ? 'degraded' : 'up',
      uptimeSec: Math.floor(process.uptime()),
      timestamp: formatD(new Date(), READ_DT),

      request_per_minute: this.rpmService.get_request_per_minute(),
      total_request_count: this.rpmService.get_total_request_count(),

      server,
      databases,
    };
  }
}
