import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';

import { CoreSocketService } from './core_socket.service';
import { SOCKET_EVENTS } from './socket.events';
import {
  SocketPingDTO,
  SocketPingSchema,
  SocketMessageDTO,
  SocketMessageSchema,
  SocketRoomDTO,
  SocketRoomSchema,
} from './zod/socket_event.schema';
import { SocketValidationPipe } from './zod/socket_validation.pipe';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/app',
})
export class SocketGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(SocketGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(private readonly _socket: CoreSocketService) {}

  afterInit(server: Server) {
    this._socket.setServer(server);
    this.logger.log('Socket Gateway Initialized');
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client Connected: ${client.id}`);

    client.emit(SOCKET_EVENTS.CONNECTION_SUCCESS, {
      message: 'Socket connected successfully',
      socket_id: client.id,
    });
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client Disconnected: ${client.id}`);
  }

  @SubscribeMessage(SOCKET_EVENTS.PING)
  handlePing(
    @ConnectedSocket() client: Socket,
    @MessageBody(new SocketValidationPipe(SocketPingSchema))
    dto: SocketPingDTO,
  ) {
    this.logger.log(`Ping from ${client.id}: ${dto.message}`);

    client.emit(SOCKET_EVENTS.PONG, {
      message: dto.message || 'pong',
      socket_id: client.id,
      time: new Date().toISOString(),
    });
  }

  @SubscribeMessage(SOCKET_EVENTS.MESSAGE)
  handleMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody(new SocketValidationPipe(SocketMessageSchema))
    dto: SocketMessageDTO,
  ) {
    this.logger.log(`Message from ${client.id}: ${dto.message}`);

    this._socket.emit(SOCKET_EVENTS.MESSAGE, {
      message: dto.message,
      socket_id: client.id,
    });
  }

  @SubscribeMessage(SOCKET_EVENTS.JOIN_ROOM)
  handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody(new SocketValidationPipe(SocketRoomSchema))
    dto: SocketRoomDTO,
  ) {
    client.join(dto.room);

    this.logger.log(`Socket ${client.id} joined room: ${dto.room}`);

    client.emit(SOCKET_EVENTS.JOIN_ROOM_SUCCESS, {
      room: dto.room,
      socket_id: client.id,
    });
  }

  @SubscribeMessage(SOCKET_EVENTS.LEAVE_ROOM)
  handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody(new SocketValidationPipe(SocketRoomSchema))
    dto: SocketRoomDTO,
  ) {
    client.leave(dto.room);

    this.logger.log(`Socket ${client.id} left room: ${dto.room}`);

    client.emit(SOCKET_EVENTS.LEAVE_ROOM_SUCCESS, {
      room: dto.room,
      socket_id: client.id,
    });
  }
}
