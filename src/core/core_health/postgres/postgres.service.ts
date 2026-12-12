import { Injectable } from '@nestjs/common';
import { Client } from 'pg';
import { DatabaseHealth } from '../terminus_types';

@Injectable()
export class PostgresHealthService {
  async check(): Promise<DatabaseHealth> {
    const start = Date.now();
    const client = new Client({
      connectionString: process.env.MAIN_POSTGRE_DATABASE_URL,
    });

    try {
      await client.connect();

      // latency
      await client.query('SELECT 1');
      const latencyMs = Date.now() - start;

      // used connections
      const usedRes = await client.query(`
        SELECT COUNT(*)::int AS used
        FROM pg_stat_activity
        WHERE datname = current_database();
      `);

      // max connections
      const maxRes = await client.query(`SHOW max_connections;`);

      // database size
      const sizeRes = await client.query(`
        SELECT pg_database_size(current_database()) AS size;
      `);

      return {
        name: 'main-postgres',
        type: 'postgres',
        status: 'up',
        latencyMs,

        connections: {
          used: usedRes.rows[0].used,
          max: Number(maxRes.rows[0].max_connections),
        },

        size: {
          usedMB: Math.round(sizeRes.rows[0].size / 1024 / 1024),
        },
      };
    } catch (err: any) {
      return {
        name: 'main-postgres',
        type: 'postgres',
        status: 'down',
        latencyMs: -1,
        error: err.message,
      };
    } finally {
      await client.end().catch(() => {});
    }
  }
}
