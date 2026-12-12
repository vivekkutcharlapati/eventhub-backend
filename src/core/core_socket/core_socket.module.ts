import { Module } from '@nestjs/common';
import { SocketGateway } from './socket.gateway';
import { CoreSocketService } from './core_socket.service';

@Module({
  providers: [SocketGateway, CoreSocketService],
  exports: [CoreSocketService],
})
export class CoreSocketModule {}
