import { Injectable, Logger } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class CoreSocketService {
  private readonly logger = new Logger(CoreSocketService.name);
  private server: Server | null = null;

  setServer(server: Server) {
    this.server = server;
    this.logger.log('Socket server instance set successfully.');
  }

  getServer(): Server | null {
    return this.server;
  }

  emit(event: string, data: any) {
    if (!this.server) {
      this.logger.warn(`Socket server not initialized. Failed emit: ${event}`);
      return;
    }

    this.server.emit(event, data);
  }

  emitToSocket(socket_id: string, event: string, data: any) {
    if (!this.server) {
      this.logger.warn(
        `Socket server not initialized. Failed emitToSocket: ${event}`,
      );
      return;
    }

    this.server.to(socket_id).emit(event, data);
  }

  emitToRoom(room: string, event: string, data: any) {
    if (!this.server) {
      this.logger.warn(
        `Socket server not initialized. Failed emitToRoom: ${event}`,
      );
      return;
    }

    this.server.to(room).emit(event, data);
  }

  emitToAdmin(admin_id: string, event: string, data: any) {
    if (!this.server) {
      this.logger.warn(
        `Socket server not initialized. Failed emitToAdmin: ${event}`,
      );
      return;
    }

    this.server.to(`admin:${admin_id}`).emit(event, data);
  }
}
