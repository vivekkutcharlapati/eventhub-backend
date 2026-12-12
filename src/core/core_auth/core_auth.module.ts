import { Global, Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { HeaderApiKeyStrategy } from './strategy/auth-header-api-key.strategy';
import { HeaderUserTypeKeyStrategy } from './strategy/auth-header-user-type.strategy';
import { HeaderUserIDKeyStrategy } from './strategy/auth-header-user-id.strategy';
import { ConfigModule } from '@nestjs/config';
import { HeaderApiCodeStrategy } from './strategy/auth-header-api-code.strategy';

@Global()
@Module({
  imports: [
    ConfigModule,
    PassportModule,
    JwtModule.register({
      global: true,
      secret: process.env.AUTH_SECRET,
      signOptions: { expiresIn: '365d' },
    }),
  ],
  providers: [
    HeaderApiKeyStrategy,
    HeaderApiCodeStrategy,
    HeaderUserIDKeyStrategy,
    HeaderUserTypeKeyStrategy,
  ],

  exports: [],
})
export class CoreAuthModule {}
