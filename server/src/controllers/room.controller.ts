import type { NextFunction, Request, Response } from 'express';
import { createRoomAccessToken } from '../services/livekit.service';
import { createRoom, requireRoom } from '../services/room.service';
import type {
  CreateRoomResponse,
  RoomExistsResponse,
  TokenRequestBody,
} from '../types/room.types';

export function createRoomHandler(_req: Request, res: Response<CreateRoomResponse>): void {
  const room = createRoom();

  res.status(201).json({
    roomCode: room.code,
    maxParticipants: room.maxParticipants,
  });
}

export function getRoomHandler(
  req: Request,
  res: Response<RoomExistsResponse>,
  next: NextFunction,
): void {
  try {
    const room = requireRoom(req.params.roomCode);

    res.json({
      exists: true,
      roomCode: room.code,
      maxParticipants: room.maxParticipants,
    });
  } catch (err) {
    next(err);
  }
}

export async function createRoomTokenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const room = requireRoom(req.params.roomCode);
    const { displayName } = (req.body ?? {}) as TokenRequestBody;

    const payload = await createRoomAccessToken(room.code, displayName);
    res.json(payload);
  } catch (err) {
    next(err);
  }
}