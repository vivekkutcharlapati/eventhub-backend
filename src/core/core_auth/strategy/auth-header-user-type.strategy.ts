import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { HeaderAPIKeyStrategy } from 'passport-headerapikey';
import { AccessUserType } from 'src/core_document/EnumsBase';

@Injectable()
export class HeaderUserTypeKeyStrategy extends PassportStrategy(
  HeaderAPIKeyStrategy,
  'user_type',
) {
  constructor() {
    // Only options + passReqToCallback. No verify callback here.
    super({ header: 'X-USER-TYPE', prefix: '' }, false);
  }

  // If you set passReqToCallback true above, use: validate(req: Request, apiKey: string)
  async validate(user_type: string) {
    const ok =
      user_type &&
      [AccessUserType.Admin, AccessUserType.User].includes(user_type as any);

    if (!ok) {
      throw new UnauthorizedException('X-USER-TYPE must be valid');
    }

    // Whatever you return becomes req.user
    return { user_type: user_type };
  }
}
