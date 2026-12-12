import { randomUUID, createHash } from 'node:crypto';
import Redis from 'ioredis';

// Models
export type RedisJobLock = {
  assert_owned: () => Promise<void>;
  release: () => Promise<void>;
};

// Lock Methods
export const redis_acquire_job_lock = async (
  redis: Redis,
  key: string,
  ttl_seconds: number = 30,
): Promise<RedisJobLock | null> => {
  const token = randomUUID();
  const ttl = Math.max(30, Math.ceil(ttl_seconds));
  if ((await redis.set(key, token, 'EX', ttl, 'NX')) !== 'OK') return null;

  let lost = false;
  let pending: Promise<void> | null = null;
  const renew = async () => {
    try {
      const renewed = await redis.eval(
        'if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("EXPIRE", KEYS[1], ARGV[2]) else return 0 end',
        1,
        key,
        token,
        ttl,
      );
      if (Number(renewed) !== 1) lost = true;
    } catch {
      lost = true;
    }
  };
  const timer = setInterval(
    () => {
      if (!pending && !lost) {
        pending = renew().finally(() => {
          pending = null;
        });
      }
    },
    Math.floor((ttl * 1000) / 3),
  );
  timer.unref();

  return {
    assert_owned: async () => {
      if (lost || (await redis.get(key)) !== token)
        throw new Error('Job lock ownership was lost.');
    },
    release: async () => {
      clearInterval(timer);
      if (pending) await pending;
      await redis.eval(
        'if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end',
        1,
        key,
        token,
      );
    },
  };
};

// Rate Limit Methods
export const redis_check_rate_limit = async (
  redis: Redis,
  prefix: string,
  api_name: string,
  matched_key: string,
  rpm: number,
): Promise<boolean> => {
  if (rpm <= 0) return true;
  const identity = createHash('sha256')
    .update(JSON.stringify([api_name, matched_key]))
    .digest('hex');
  const key = `${prefix}${identity}_${Math.floor(Date.now() / 60000)}`;
  const count = await redis.eval(
    'local count = redis.call("INCR", KEYS[1]); if count == 1 then redis.call("EXPIRE", KEYS[1], 60) end; return count',
    1,
    key,
  );
  return Number(count) <= rpm;
};
