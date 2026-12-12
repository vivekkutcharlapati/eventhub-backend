import { Injectable } from '@nestjs/common';
import * as si from 'systeminformation';
import { ServerHealth } from '../terminus_types';

@Injectable()
export class SystemService {
  private cache: ServerHealth | null = null;
  private cacheAt = 0;
  private readonly CACHE_TTL = 30_000; // 30s cache

  async getServerHealth(): Promise<ServerHealth> {
    const now = Date.now();

    if (this.cache && now - this.cacheAt < this.CACHE_TTL) {
      return this.cache;
    }

    const health = await this.collectServerHealth();
    this.cache = health;
    this.cacheAt = now;

    return health;
  }

  private async collectServerHealth(): Promise<ServerHealth> {
    const [cpuLoad, mem, disks] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.fsSize(),
    ]);

    const mainDisk = disks[0];
    const procMem = process.memoryUsage();

    const totalServerMB = Math.round(mem.total / 1024 / 1024);
    const appUsedMB = Math.round(procMem.rss / 1024 / 1024);

    return {
      cpu: {
        cores: cpuLoad.cpus.length,
        usagePct: Number(cpuLoad.currentLoad.toFixed(2)),
      },

      ram: {
        totalMB: totalServerMB,
        usedMB: appUsedMB,
        usagePctOfServer: Number(
          ((appUsedMB / totalServerMB) * 100).toFixed(2),
        ),
        type: 'dynamic',
        limitMB: null,
      },

      disk: {
        totalGB: Number((mainDisk.size / 1024 ** 3).toFixed(2)),
        usedGB: Number((mainDisk.used / 1024 ** 3).toFixed(2)),
        availableGB: Number((mainDisk.available / 1024 ** 3).toFixed(2)),
      },
    };
  }
}
