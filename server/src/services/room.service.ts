import { randomInt } from 'node:crypto';
import { AppError } from '../middlewares/error.middleware';
import type { RoomRecord } from '../types/room.types';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const DEFAULT_MAX_PARTICIPANTS = 10;

const activeRooms = new Map<string, RoomRecord>();

export function normalizeRoomCode(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw ?? '';
  return value.trim().toUpperCase();
}

export function isValidRoomCodeFormat(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

export function createRoom(): RoomRecord {
  let code = '';

  do {
    let generated = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      generated += ROOM_CODE_ALPHABET[randomInt(0, ROOM_CODE_ALPHABET.length)];
    }
    code = generated;
  } while (activeRooms.has(code));

  const record: RoomRecord = {
    code,
    createdAt: Date.now(),
    maxParticipants: DEFAULT_MAX_PARTICIPANTS,
  };

  activeRooms.set(code, record);
  return record;
}

export function requireRoom(rawCode: string | string[] | undefined): RoomRecord {
  const code = normalizeRoomCode(rawCode);

  if (!isValidRoomCodeFormat(code)) {
    throw new AppError(400, 'Invalid room code format. Expected 6 alphanumeric characters.');
  }

  const room = activeRooms.get(code);
  if (!room) {
    throw new AppError(404, 'Room not found.');
  }

  return room;
}