import 'dotenv/config';

export const env = {
  PORT: Number(process.env.PORT) || 8000,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  LIVEKIT_URL: (process.env.LIVEKIT_URL || '').trim(),
  LIVEKIT_API_KEY: (process.env.LIVEKIT_API_KEY || '').trim(),
  LIVEKIT_API_SECRET: (process.env.LIVEKIT_API_SECRET || '').trim(),
} as const;

export function hasLiveKitConfig(): boolean {
  return Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
}