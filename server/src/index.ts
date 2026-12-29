import { hasLiveKitConfig, mintParticipantToken } from './livekit';
import { FoveaState } from './state.do';
import type { ActionResult, Env, TokenRequestBody, TokenResponse } from './types';

export { FoveaState };

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin');
  if (!origin) return {};

  const allowed = (env.CLIENT_URL ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const requestOrigin = new URL(request.url).origin;
  const isAllowed =
    origin === requestOrigin ||
    allowed.includes(origin) ||
    /^https?:\/\/localhost(:\d+)?$/i.test(origin);

  if (!isAllowed) return {};

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

function fromActionResult<T>(
  result: ActionResult<T>,
  corsHeaders: Record<string, string>,
): Response {
  return result.ok
    ? jsonResponse(result.data, result.status, corsHeaders)
    : jsonResponse({ error: result.error }, result.status, corsHeaders);
}

function safeDecodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'GET' && path === '/api/health') {
      return jsonResponse({ ok: true }, 200, corsHeaders);
    }

    const state = env.FOVEA_STATE.getByName('global');

    if (request.method === 'POST' && path === '/api/rooms') {
      const result = await state.createRoom();
      return fromActionResult(result, corsHeaders);
    }

    const roomMatch = path.match(/^\/api\/rooms\/([^/]+)$/);
    if (request.method === 'GET' && roomMatch) {
      const result = await state.getRoom(safeDecodeParam(roomMatch[1]));
      return fromActionResult(result, corsHeaders);
    }

    const tokenMatch = path.match(/^\/api\/rooms\/([^/]+)\/token$/);
    if (request.method === 'POST' && tokenMatch) {
      const roomResult = await state.getRoom(safeDecodeParam(tokenMatch[1]));
      if (!roomResult.ok) {
        return fromActionResult(roomResult, corsHeaders);
      }

      if (!hasLiveKitConfig(env)) {
        return jsonResponse(
          { error: 'LiveKit credentials are missing in Worker secrets.' },
          500,
          corsHeaders,
        );
      }

      let body: TokenRequestBody = {};
      try {
        body = (await request.json()) as TokenRequestBody;
      } catch {
        // Empty or invalid JSON falls back to Guest
      }

      const cleanName = (body.displayName ?? '').trim().slice(0, 40) || 'Guest';
      const participantId = `user-${crypto.randomUUID()}`;

      try {
        const token = await mintParticipantToken(env, {
          roomCode: roomResult.data.roomCode,
          participantId,
          displayName: cleanName,
        });

        const payload: TokenResponse = {
          token,
          livekitUrl: env.LIVEKIT_URL.trim(),
          roomCode: roomResult.data.roomCode,
          participantId,
          displayName: cleanName,
        };
        return jsonResponse(payload, 200, corsHeaders);
      } catch (err) {
        console.error('Token minting failed:', err);
        return jsonResponse({ error: 'Could not generate room token.' }, 500, corsHeaders);
      }
    }

    return jsonResponse(
      { error: `Route not found: ${request.method} ${url.pathname}` },
      404,
      corsHeaders,
    );
  },
} satisfies ExportedHandler<Env>;