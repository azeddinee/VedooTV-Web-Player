import type { FastifyInstance } from 'fastify';
import { normalizeServerUrl } from '../xtream/url';
import { XtreamClient, assertUsableAccount, mapUserInfoToAccount } from '../xtream/client';
import { sessionStore } from '../services/session-store';
import type { RouteOptions } from './connection';

interface WebSessionResponse {
  user?: { name?: string | null; email?: string | null };
  plan?: string;
  expiresAt?: string;
  credentials?: { server?: string; username?: string; password?: string };
}

export async function vedootvRoutes(app: FastifyInstance, options: RouteOptions): Promise<void> {
  app.post('/api/vedootv/connect', async (request, reply) => {
    const cookie = request.headers.cookie;
    const bridgeSecret = process.env.WEB_PLAYER_BRIDGE_SECRET;
    const appUrl = process.env.VEDOOTV_APP_URL ?? 'https://dash.vedootv.com';

    if (!bridgeSecret) {
      reply.code(503);
      return { error: { code: 'UNKNOWN', message: 'VedooTV account connection is not configured yet.' } };
    }
    if (!cookie) {
      reply.code(401);
      return { error: { code: 'AUTH_FAILED', message: 'Sign in to your VedooTV account to continue.' } };
    }

    let bridgeResponse: Response;
    try {
      bridgeResponse = await fetch(new URL('/api/player/web-session', appUrl), {
        method: 'GET',
        headers: {
          accept: 'application/json',
          cookie,
          'x-vedootv-player-secret': bridgeSecret,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      });
    } catch {
      reply.code(502);
      return { error: { code: 'NETWORK_ERROR', message: 'Could not reach VedooTV account services. Please try again.' } };
    }

    const payload = await bridgeResponse.json().catch(() => null) as WebSessionResponse | { error?: string } | null;
    if (!bridgeResponse.ok) {
      const message = payload && 'error' in payload && typeof payload.error === 'string'
        ? payload.error
        : 'Unable to verify your VedooTV account.';
      reply.code(bridgeResponse.status === 401 ? 401 : bridgeResponse.status === 403 ? 403 : 502);
      return {
        error: {
          code: bridgeResponse.status === 401 ? 'AUTH_FAILED' : bridgeResponse.status === 403 ? 'ACCOUNT_DISABLED' : 'UNKNOWN',
          message,
        },
      };
    }

    const data = payload as WebSessionResponse | null;
    const credentials = data?.credentials;
    if (!credentials?.server || !credentials.username || !credentials.password) {
      reply.code(502);
      return { error: { code: 'INVALID_RESPONSE', message: 'VedooTV returned an incomplete player session.' } };
    }

    const client = new XtreamClient({
      baseUrl: normalizeServerUrl(credentials.server),
      username: credentials.username,
      password: credentials.password,
      allowPrivateHosts: options.allowPrivateHosts,
      allowInsecureTls: options.allowInsecureTls,
    });

    const bootstrap = await client.fetchBootstrap();
    assertUsableAccount(bootstrap.userInfo);
    const account = mapUserInfoToAccount(bootstrap.userInfo);
    const subscriptionExpiry = data?.expiresAt ? new Date(data.expiresAt) : null;
    if (subscriptionExpiry !== null && (!Number.isFinite(subscriptionExpiry.getTime()) || subscriptionExpiry.getTime() <= Date.now())) {
      reply.code(403);
      return { error: { code: 'ACCOUNT_DISABLED', message: 'Your VedooTV subscription has expired.' } };
    }
    const session = sessionStore.create(client, 'm3u8', bootstrap.serverInfo, subscriptionExpiry, 'vedootv');

    reply.code(201);
    return {
      connectionId: session.id,
      account,
      user: data?.user ?? null,
      plan: data?.plan ?? null,
      expiresAt: data?.expiresAt ?? null,
    };
  });
}
