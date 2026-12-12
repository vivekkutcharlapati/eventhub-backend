import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { HeaderAPIKeyStrategy } from 'passport-headerapikey';
import { isValidUUID } from 'src/core_global_utils/common_utils/common_utils';

@Injectable()
export class HeaderUserIDKeyStrategy extends PassportStrategy(
  HeaderAPIKeyStrategy,
  'user_id',
) {
  constructor() {
    super({ header: 'X-USER-ID', prefix: '' }, false);
  }

  async validate(user_id: string) {
    if (!user_id || user_id.length === 0) {
      throw new UnauthorizedException('X-USER-ID required');
    }
    if (!isValidUUID(user_id)) {
      throw new UnauthorizedException('Invalid X-USER-ID format');
    }
    return { user_id: user_id };
  }
}
