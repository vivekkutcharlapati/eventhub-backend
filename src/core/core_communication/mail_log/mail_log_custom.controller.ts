import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiParam, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { AuthTokenGuard } from 'src/core/core_auth/strategy/auth.guard';

import { MailLogCustomService } from './mail_log_custom.service';
import {
  ApiSecurityRequired,
  HEADER_KEYS,
} from 'src/core_global_utils/swagger_utils/swagger_utils';

@Controller('mail_log_custom')
@ApiTags('mail_log_custom')
@UseGuards(
  AuthGuard('api-key'),
  AuthGuard('user_id'),
  AuthGuard('user_type'),
  AuthTokenGuard,
)
@ApiSecurityRequired(
  HEADER_KEYS.API_KEY,
  HEADER_KEYS.USER_ID,
  HEADER_KEYS.USER_TYPE,
  HEADER_KEYS.AUTHORIZATION,
)
export class MailLogCustomController {
  constructor(private readonly _service: MailLogCustomService) {}

  @Get('test_text/:email_id')
  @ApiParam({ name: 'email_id' })
  send_test_text_mail(@Param('email_id') email_id: string) {
    return this._service.send_test_text_mail(email_id);
  }

  @Get('test_html/:email_id')
  @ApiParam({ name: 'email_id' })
  send_test_html_mail(@Param('email_id') email_id: string) {
    return this._service.send_test_html_mail(email_id);
  }
}
