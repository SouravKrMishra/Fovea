import { DurableObject } from 'cloudflare:workers';
import type {
  ActionResult,
  CreateRoomResponse,
  Env,
  RoomExistsResponse,
} from './types';

// 32 typo-resistant characters (power of 2 -> unbiased bitmask indexing)
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const DEFAULT_MAX_PARTICIPANTS = 10;
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function isValidRoomCodeFormat(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

function generateRoomCode(): string {
  const bytes = new Uint8Array(ROOM_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i] & 31];
  }
  return code;
}

export class FoveaState extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS rooms (
          code TEXT PRIMARY KEY,
          created_at INTEGER NOT NULL,
          max_participants INTEGER NOT NULL
        )
      `);
    });
  }

  private pruneExpiredRooms(now: number): void {
    this.ctx.storage.sql.exec(
      'DELETE FROM rooms WHERE created_at < ?',
      now - ROOM_TTL_MS,
    );
  }

  private findRoom(
    code: string,
  ): { code: string; created_at: number; max_participants: number } | null {
    const rows = this.ctx.storage.sql
      .exec<{ code: string; created_at: number; max_participants: number }>(
        'SELECT code, created_at, max_participants FROM rooms WHERE code = ?',
        code,
      )
      .toArray();
    return rows[0] ?? null;
  }

  async createRoom(): Promise<ActionResult<CreateRoomResponse>> {
    const now = Date.now();
    this.pruneExpiredRooms(now);

    let code = '';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = generateRoomCode();
      if (!this.findRoom(candidate)) {
        code = candidate;
        break;
      }
    }

    if (!code) {
      return { ok: false, status: 500, error: 'Could not allocate a unique room code.' };
    }

    this.ctx.storage.sql.exec(
      'INSERT INTO rooms (code, created_at, max_participants) VALUES (?, ?, ?)',
      code,
      now,
      DEFAULT_MAX_PARTICIPANTS,
    );

    return {
      ok: true,
      status: 201,
      data: {
        roomCode: code,
        maxParticipants: DEFAULT_MAX_PARTICIPANTS,
      },
    };
  }

  async getRoom(rawCode: string): Promise<ActionResult<RoomExistsResponse>> {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCodeFormat(code)) {
      return {
        ok: false,
        status: 400,
        error: 'Invalid room code format. Expected 6 alphanumeric characters.',
      };
    }

    this.pruneExpiredRooms(Date.now());
    const room = this.findRoom(code);
    if (!room) {
      return { ok: false, status: 404, error: 'Room not found.' };
    }

    return {
      ok: true,
      status: 200,
      data: {
        exists: true,
        roomCode: room.code,
        maxParticipants: room.max_participants,
      },
    };
  }
}