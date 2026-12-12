import { Injectable } from '@nestjs/common';

import { PrismaPostgreDBService } from 'src/core/core_database_connection/prisma_postgre_db.service';

import { isValidUUID } from 'src/core_global_utils/common_utils/common_utils';

import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import {
  redis_get_json,
  redis_save,
  redis_save_json,
} from 'src/core_global_utils/redis_utils/redis_utils';

const cache_key_dt = `${process.env.REDIS_CACHE_KEY}_mm_mdf_dt_`;
const cache_key_d = `${process.env.REDIS_CACHE_KEY}_mm_mdf_d_`;
const cache_key_t = `${process.env.REDIS_CACHE_KEY}_mm_mdf_t_`;
const cache_key_all = `${process.env.REDIS_CACHE_KEY}_mm_mdf_all_`;

@Injectable()
export class DateFormatCustomService {
  constructor(
    private readonly prisma: PrismaPostgreDBService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async date_format_full(id: string) {
    const format = 'YYYY-MM-DD HH:mm:ss';
    if (!isValidUUID(id)) return format;
    const cache_data = await this.redis.get(`${cache_key_dt}${id}`);
    if (cache_data) {
      return cache_data;
    }
    const result = await this.prisma.dateFormat.findUnique({
      where: { date_format_id: id },
    });
    if (result && result.date_format_date) {
      const format = result.date_format_date + ' ' + result.date_format_time;
      await redis_save(this.redis, `${cache_key_dt}${id}`, format);
      return format;
    } else {
      return format;
    }
  }

  async date_format_date(id: string) {
    const format = 'YYYY-MM-DD';
    if (!isValidUUID(id)) return format;
    const cache_data = await this.redis.get(`${cache_key_d}${id}`);
    if (cache_data) {
      return cache_data;
    }
    const result = await this.prisma.dateFormat.findUnique({
      where: { date_format_id: id },
    });
    if (result && result.date_format_date) {
      const format = result.date_format_date;
      await redis_save(this.redis, `${cache_key_d}${id}`, format);
      return format;
    } else {
      return format;
    }
  }

  async date_format_time(id: string) {
    const format = 'HH:mm:ss';
    if (!isValidUUID(id)) return format;
    const cache_data = await this.redis.get(`${cache_key_t}${id}`);
    if (cache_data) {
      return cache_data;
    }
    const result = await this.prisma.dateFormat.findUnique({
      where: { date_format_id: id },
    });
    if (result && result.date_format_time) {
      const format = result.date_format_time;
      await redis_save(this.redis, `${cache_key_t}${id}`, format);
      return format;
    } else {
      return format;
    }
  }

  async date_format_all(id: string): Promise<{
    FR_DT: string;
    FR_D: string;
    FR_T: string;
  }> {
    const defaults = {
      FR_DT: 'YYYY-MM-DD HH:mm:ss',
      FR_D: 'YYYY-MM-DD',
      FR_T: 'HH:mm:ss',
    };

    if (!isValidUUID(id)) return defaults;

    const cache_data = await redis_get_json<{
      FR_DT: string;
      FR_D: string;
      FR_T: string;
    }>(this.redis, `${cache_key_all}${id}`);
    if (cache_data) return cache_data;

    const result = await this.prisma.dateFormat.findUnique({
      where: { date_format_id: id },
    });

    if (result && result.date_format_date && result.date_format_time) {
      const formats = {
        FR_DT: result.date_format_date + ' ' + result.date_format_time,
        FR_D: result.date_format_date,
        FR_T: result.date_format_time,
      };
      await redis_save_json(this.redis, `${cache_key_all}${id}`, formats);
      return formats;
    }

    return defaults;
  }
}
