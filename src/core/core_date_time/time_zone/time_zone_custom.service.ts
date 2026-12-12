import { Injectable } from '@nestjs/common';

import { PrismaPostgreDBService } from 'src/core/core_database_connection/prisma_postgre_db.service';

import { isValidUUID } from 'src/core_global_utils/common_utils/common_utils';

import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import {
  clear_redis_all,
  redis_save,
} from 'src/core_global_utils/redis_utils/redis_utils';

const cache_key_m_identifier = `${process.env.REDIS_CACHE_KEY}_mm_mtz_identifier_`;
const cache_key_m_offset_seconds = `${process.env.REDIS_CACHE_KEY}_mm_mtz_offset_seconds_`;
const cache_key_m_offset_ms = `${process.env.REDIS_CACHE_KEY}_mm_mtz_offset_ms_`;

@Injectable()
export class TimeZoneCustomService {
  constructor(
    private readonly prisma: PrismaPostgreDBService,
    @InjectRedis() private readonly redis: Redis,
  ) {}
  async getTimeZoneIdentifier(id: string): Promise<string> {
    const fallback = 'UTC';
    if (!id) return fallback;
    if (!isValidUUID(id)) return fallback;
    const cache_data = await this.redis.get(`${cache_key_m_identifier}${id}`);
    if (cache_data) {
      return cache_data;
    }
    const result = await this.prisma.timeZone.findUnique({
      where: { time_zone_id: id },
    });
    if (result && result.time_zone_identifier) {
      await redis_save(
        this.redis,
        `${cache_key_m_identifier}${id}`,
        result.time_zone_identifier,
      );
      return result.time_zone_identifier;
    } else {
      return fallback;
    }
  }

  async get_time_zone_offset_seconds(id: string): Promise<number> {
    const fallback = 0;
    if (!isValidUUID(id)) return fallback;
    const cache_data = await this.redis.get(
      `${cache_key_m_offset_seconds}${id}`,
    );
    if (cache_data) {
      return Number(cache_data);
    }
    const result = await this.prisma.timeZone.findUnique({
      where: { time_zone_id: id },
    });
    if (result && result.time_zone_offset_seconds) {
      await redis_save(
        this.redis,
        `${cache_key_m_offset_seconds}${id}`,
        String(result.time_zone_offset_seconds),
      );
      return result.time_zone_offset_seconds;
    } else {
      return fallback;
    }
  }

  async get_time_zone_offset_ms(id: string): Promise<number> {
    const fallback = 0;
    if (!isValidUUID(id)) return fallback;
    const cache_data = await this.redis.get(`${cache_key_m_offset_ms}${id}`);
    if (cache_data) {
      return Number(cache_data);
    }
    const result = await this.prisma.timeZone.findUnique({
      where: { time_zone_id: id },
    });
    if (result && result.time_zone_offset_seconds) {
      const ms = result.time_zone_offset_seconds * 1000;
      await redis_save(this.redis, `${cache_key_m_offset_ms}${id}`, String(ms));
      return ms;
    } else {
      return fallback;
    }
  }

  // MasterMainTimeZone Cache
  async reset_cache(country_id) {
    await clear_redis_all(this.redis, cache_key_m_identifier, country_id);
    await clear_redis_all(this.redis, cache_key_m_offset_seconds, country_id);
    await clear_redis_all(this.redis, cache_key_m_offset_ms, country_id);
  }
}
