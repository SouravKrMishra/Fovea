import type {
  CreateRoomResponse,
  RoomExistsResponse,
  TokenResponse,
} from '../types/room.types';

// const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, ''); for production and uncomment the below code
const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/$/, '');

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  const data = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error || `Request failed with status ${response.status}.`,
    );
  }

  return data as T;
}

export function createRoom(): Promise<CreateRoomResponse> {
  return request<CreateRoomResponse>('/api/rooms', { method: 'POST' });
}

export function checkRoom(roomCode: string): Promise<RoomExistsResponse> {
  return request<RoomExistsResponse>(
    `/api/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}`,
  );
}

export function fetchRoomToken(
  roomCode: string,
  displayName: string,
): Promise<TokenResponse> {
  return request<TokenResponse>(
    `/api/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}/token`,
    {
      method: 'POST',
      body: JSON.stringify({ displayName }),
    },
  );
}