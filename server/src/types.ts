export interface Env {
  FOVEA_STATE: DurableObjectNamespace<import('./state.do').FoveaState>;
  CLIENT_URL?: string;
  LIVEKIT_URL: string;
  LIVEKIT_API_KEY: string;
  LIVEKIT_API_SECRET: string;
}

export interface CreateRoomResponse {
  roomCode: string;
  maxParticipants: number;
}

export interface RoomExistsResponse {
  exists: true;
  roomCode: string;
  maxParticipants: number;
}

export interface TokenRequestBody {
  displayName?: string;
}

export interface TokenResponse {
  token: string;
  livekitUrl: string;
  roomCode: string;
  participantId: string;
  displayName: string;
}

export type ActionResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string };