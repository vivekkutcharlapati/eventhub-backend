import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { HeaderAPIKeyStrategy } from 'passport-headerapikey';

@Injectable()
export class HeaderApiCodeStrategy extends PassportStrategy(
  HeaderAPIKeyStrategy,
  'api-code',
) {
  constructor(private readonly config: ConfigService) {
    super({ header: 'X-API-CODE', prefix: '' }, false);
  }

  validate(api_code: string) {
    const expected =
      this.config.get<string>('API_CODE') ?? process.env.API_CODE;

    if (!expected || api_code !== expected) {
      throw new UnauthorizedException('Invalid X-API-CODE');
    }

    return { api_code: api_code };
  }
}
