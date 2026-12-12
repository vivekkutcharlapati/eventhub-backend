import { Controller, Get } from '@nestjs/common';
import { HealthResponse } from './terminus_types';
import { ApiTags } from '@nestjs/swagger';
import { CoreHealthCustomService } from './core_health_custom.service';

@Controller('core_health_custom')
@ApiTags('core_health_custom')
export class CoreHealthCustomController {
  constructor(private readonly _service: CoreHealthCustomService) {}

  @Get('details')
  async details(): Promise<HealthResponse> {
    return this._service.getHealthDetails();
  }
}
