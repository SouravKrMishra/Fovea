import type { Env } from './types';

const encoder = new TextEncoder();

function base64UrlEncode(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? encoder.encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function signJwt(
  apiSecret: string,
  payload: Record<string, unknown>,
): Promise<string> {
  const headerPart = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadPart = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerPart}.${payloadPart}`;

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(apiSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput));
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export function hasLiveKitConfig(env: Env): boolean {
  return Boolean(
    env.LIVEKIT_URL?.trim() &&
      env.LIVEKIT_API_KEY?.trim() &&
      env.LIVEKIT_API_SECRET?.trim(),
  );
}

export async function mintParticipantToken(
  env: Env,
  params: { roomCode: string; participantId: string; displayName: string },
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  return signJwt(env.LIVEKIT_API_SECRET.trim(), {
    iss: env.LIVEKIT_API_KEY.trim(),
    sub: params.participantId,
    jti: params.participantId,
    name: params.displayName,
    nbf: nowSec,
    exp: nowSec + 3600,
    video: {
      room: params.roomCode,
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    },
  });
}