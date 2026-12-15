import { randomUUID } from 'node:crypto';
import { AccessToken } from 'livekit-server-sdk';
import { env, hasLiveKitConfig } from '../config/env';
import { AppError } from '../middlewares/error.middleware';
import type { TokenResponse } from '../types/room.types';

export async function createRoomAccessToken(
  roomCode: string,
  displayName?: string,
): Promise<TokenResponse> {
  if (!hasLiveKitConfig()) {
    throw new AppError(500, 'LiveKit credentials are missing in server/.env.');
  }

  const cleanName = (displayName ?? '').trim().slice(0, 40) || 'Guest';
  const participantId = `user-${randomUUID()}`;

  const accessToken = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
    identity: participantId,
    name: cleanName,
    ttl: '1h',
  });

  accessToken.addGrant({
    room: roomCode,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });

  const token = await accessToken.toJwt();

  return {
    token,
    livekitUrl: env.LIVEKIT_URL,
    roomCode,
    participantId,
    displayName: cleanName,
  };
}