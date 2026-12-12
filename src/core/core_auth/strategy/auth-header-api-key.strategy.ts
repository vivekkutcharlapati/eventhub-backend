import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { HeaderAPIKeyStrategy } from 'passport-headerapikey';

@Injectable()
export class HeaderApiKeyStrategy extends PassportStrategy(
  HeaderAPIKeyStrategy,
  'api-key',
) {
  constructor(private readonly config: ConfigService) {
    super({ header: 'X-API-KEY', prefix: '' }, false);
  }

  validate(api_key: string) {
    const expected = this.config.get<string>('API_KEY') ?? process.env.API_KEY;

    if (!expected || api_key !== expected) {
      throw new UnauthorizedException('Invalid X-API-KEY');
    }

    return { api_key: api_key };
  }
}
