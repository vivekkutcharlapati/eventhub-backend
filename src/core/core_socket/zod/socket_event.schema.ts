import {
  z_string_mandatory,
  z_string_optional,
} from 'src/core_global_utils/zod_utils/zod_schema_utils';
import { z } from 'zod';

// Socket Ping Schema
export const SocketPingSchema = z.object({
  message: z_string_optional('Message', '', { max_length: 255 }),
});
export type SocketPingDTO = z.infer<typeof SocketPingSchema>;

// Socket Message Schema
export const SocketMessageSchema = z.object({
  message: z_string_mandatory('Message', '', { max_length: 255 }),
});
export type SocketMessageDTO = z.infer<typeof SocketMessageSchema>;

// Socket Join Room Schema
export const SocketRoomSchema = z.object({
  room: z_string_mandatory('Room Name', '', { max_length: 255 }),
});
export type SocketRoomDTO = z.infer<typeof SocketRoomSchema>;
