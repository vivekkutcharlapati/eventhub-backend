import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello() {
    return {
      name: 'ACV INFRA CONNECT POSTGRE NEST API',
      version: '1',
      env_name: process.env.VERSION_DETAILS,
    };
  }
}
