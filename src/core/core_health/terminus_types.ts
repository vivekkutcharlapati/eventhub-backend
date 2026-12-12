export type HealthStatus = 'up' | 'degraded' | 'down';

/* ===================== SERVER ===================== */

export interface ServerHealth {
  cpu: {
    cores: number;
    usagePct: number;
  };

  ram: {
    totalMB: number;
    usedMB: number; // app RSS
    usagePctOfServer: number; // app %
    type: 'dynamic' | 'fixed';
    limitMB: number | null;
  };

  disk: {
    totalGB: number;
    usedGB: number;
    availableGB: number;
  };
}

/* ===================== DATABASE ===================== */

export interface DatabaseHealth {
  name: string;
  type: 'postgres' | 'mongodb' | 'scylladb' | 'redis';

  status: HealthStatus;
  latencyMs: number;

  connections?: {
    used: number;
    max: number;
  };

  size?: {
    usedMB: number;
    totalMB?: number;
  };

  error?: string;
}

/* ===================== ROOT ===================== */

export interface HealthResponse {
  status: HealthStatus;
  uptimeSec: number;
  timestamp: string;
  request_per_minute: number;
  total_request_count: number;

  server: ServerHealth;
  databases: DatabaseHealth[];
}
