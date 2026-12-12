export const SOCKET_EVENTS = {
  CONNECTION_SUCCESS: 'connection_success',
  CONNECTION_ERROR: 'connection_error',

  PING: 'ping',
  PONG: 'pong',

  MESSAGE: 'message',

  JOIN_ROOM: 'join_room',
  JOIN_ROOM_SUCCESS: 'join_room_success',

  LEAVE_ROOM: 'leave_room',
  LEAVE_ROOM_SUCCESS: 'leave_room_success',
} as const;

export type SocketEventKey = keyof typeof SOCKET_EVENTS;
export type SocketEventValue =
  (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];
