import type { FastifyInstance, FastifyRequest } from 'fastify';
import { request as undiciRequest } from 'undici';
import type { Channel } from '../schemas/catalog';
import { sessionStore } from '../services/session-store';
import { validateRemoteUrl, resolveRedirect } from '../security/ssrf';
import { XTREAM_USER_AGENT } from '../xtream/client';
import { sessionNotFoundError } from '../xtream/errors';
import {
  mapCategories,
  mapLiveStreams,
  mapSeriesInfo,
  mapSeriesList,
  mapVodStreams,
} from '../xtream/mappers/catalog';
import type { CatalogType } from '../schemas/catalog';
import { bindAbortToRequest, parseCatalogType, parseSafeIdParam, requireSession } from './session';
import type { StoredSession } from '../services/session-store';

const ALL_CATEGORY_KEY = 'all';

function streamsCacheKey(type: CatalogType, categoryId: string): string {
  return `${type}:${categoryId}`;
}

/** Shared cache-fill used by the catalog routes and the playlist exporter. */
export async function getCategoriesCached(
  session: StoredSession,
  type: CatalogType,
  signal?: AbortSignal,
) {
  const cached = session.catalog.categories.get(type);
  if (cached !== undefined) return cached;

  const raw = await session.client.fetchCatalogCategories(type, signal);
  const items = mapCategories(raw);
  session.catalog.categories.set(type, items);
  return items;
}

export async function getStreamsCached(
  session: StoredSession,
  type: CatalogType,
  categoryId: string | null,
  signal?: AbortSignal,
) {
  const cacheId = categoryId ?? ALL_CATEGORY_KEY;
  const key = streamsCacheKey(type, cacheId);
  const cached = session.catalog.streamsByCategoryKey.get(key);
  if (cached !== undefined) return cached;

  const raw = await session.client.fetchCatalogStreams(type, categoryId ?? '', signal);
  let items;
  if (type === 'tv') {
    items = mapLiveStreams(raw);
  } else if (type === 'movies') {
    items = mapVodStreams(raw);
  } else {
    items = mapSeriesList(raw);
  }
  session.catalog.streamsByCategoryKey.set(key, items);
  return items;
}

async function loadStreams(request: FastifyRequest, type: CatalogType, categoryId: string | null) {
  const session = requireSession(request);
  const signal = bindAbortToRequest(request).signal;
  const items = await getStreamsCached(session, type, categoryId, signal);
  if (type !== 'tv') return { items };
  return { items: (items as Channel[]).map((channel) => ({ ...channel, logo: channel.logo ? `/api/channel-logo/${session.id}/${encodeURIComponent(channel.id)}` : null })) };
}

export async function catalogRoutes(app: FastifyInstance, options: { allowPrivateHosts?: boolean } = {}): Promise<void> {
  app.get('/api/categories/:type', async (request) => {
    const type = parseCatalogType((request.params as Record<string, unknown>).type);
    const session = requireSession(request);
    const signal = bindAbortToRequest(request).signal;
    return { items: await getCategoriesCached(session, type, signal) };
  });

  // Full catalog for a type (used by content search).
  app.get('/api/streams/:type', async (request) => {
    const type = parseCatalogType((request.params as Record<string, unknown>).type);
    return loadStreams(request, type, null);
  });

  app.get('/api/streams/:type/:categoryId', async (request) => {
    const params = request.params as Record<string, unknown>;
    const type = parseCatalogType(params.type);
    const categoryId = parseSafeIdParam(params.categoryId, 'category id');
    return loadStreams(request, type, categoryId);
  });

  // Serve provider logos through our own origin. This avoids browser mixed-content,
  // hotlink/CORS and provider TLS quirks while only allowing URLs already present
  // in this authenticated session's cached live-channel catalogue.
  app.get('/api/channel-logo/:connectionId/:channelId', async (request, reply) => {
    const params = request.params as Record<string, unknown>;
    const connectionId = typeof params.connectionId === 'string' ? params.connectionId : '';
    const channelId = parseSafeIdParam(params.channelId, 'channel id');
    const session = sessionStore.get(connectionId);
    if (!session || (session.expiresAt !== null && session.expiresAt.getTime() <= Date.now())) {
      if (session) sessionStore.delete(session.id);
      throw sessionNotFoundError();
    }

    let sourceUrl: string | null = null;
    for (const group of session.catalog.streamsByCategoryKey.values()) {
      const match = (group as Channel[]).find((channel) => channel.id === channelId && channel.logo);
      if (match?.logo) { sourceUrl = match.logo; break; }
    }
    if (!sourceUrl) {
      reply.code(404);
      return { error: { code: 'NOT_FOUND', message: 'Channel logo not found.' } };
    }

    const controller = bindAbortToRequest(request);
    let current = await validateRemoteUrl(sourceUrl, options);
    let upstream;
    for (let hop = 0; ; hop += 1) {
      upstream = await undiciRequest(current, {
        signal: controller.signal,
        headersTimeout: 10000,
        bodyTimeout: 10000,
        headers: {
          'user-agent': XTREAM_USER_AGENT,
          accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
          referer: `${session.client.portalBaseUrl}/`,
        },
      });
      if (![301, 302, 303, 307, 308].includes(upstream.statusCode)) break;
      await upstream.body.dump();
      if (hop >= 3) {
        reply.code(502);
        return { error: { code: 'IMAGE_REDIRECT', message: 'Too many image redirects.' } };
      }
      const rawLocation = upstream.headers.location;
      const location = Array.isArray(rawLocation) ? rawLocation[0] : rawLocation;
      current = await validateRemoteUrl(resolveRedirect(current, location ?? null), options);
    }

    const contentTypeHeader = upstream.headers['content-type'];
    const contentType = Array.isArray(contentTypeHeader) ? contentTypeHeader[0] : contentTypeHeader;
    if (upstream.statusCode < 200 || upstream.statusCode >= 300 || !contentType?.toLowerCase().startsWith('image/')) {
      await upstream.body.dump().catch(() => undefined);
      reply.code(502);
      return { error: { code: 'IMAGE_UNAVAILABLE', message: 'Provider logo is unavailable.' } };
    }

    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of upstream.body) {
      total += chunk.byteLength;
      if (total > 5 * 1024 * 1024) {
        reply.code(413);
        return { error: { code: 'IMAGE_TOO_LARGE', message: 'Provider logo is too large.' } };
      }
      chunks.push(Buffer.from(chunk));
    }
    reply.header('content-type', contentType);
    reply.header('cache-control', 'public, max-age=86400, stale-while-revalidate=604800');
    reply.header('x-content-type-options', 'nosniff');
    return reply.send(Buffer.concat(chunks));
  });

  app.get('/api/epg/:channelId', async (request) => {
    const channelId = parseSafeIdParam((request.params as Record<string, unknown>).channelId, 'channel id');
    const session = requireSession(request);
    const signal = bindAbortToRequest(request).signal;
    let raw: unknown;
    try {
      raw = await session.client.fetchAction('get_simple_data_table', { stream_id: channelId }, signal);
    } catch {
      raw = await session.client.fetchAction('get_short_epg', { stream_id: channelId, limit: '48' }, signal);
    }
    const extractRows = (payload: unknown): unknown[] => Array.isArray(payload) ? payload : (payload && typeof payload === 'object' && Array.isArray((payload as Record<string, unknown>).epg_listings) ? (payload as { epg_listings: unknown[] }).epg_listings : []);
    let rows = extractRows(raw);
    if (rows.length === 0) {
      const fallback = await session.client.fetchAction('get_short_epg', { stream_id: channelId, limit: '48' }, signal);
      rows = extractRows(fallback);
    }
    const decode = (value: unknown): string | null => {
      if (typeof value !== 'string' || !value.trim()) return null;
      try { const decoded = Buffer.from(value, 'base64').toString('utf8'); return decoded.trim() || value; } catch { return value; }
    };
    const items = rows.map((row, index) => {
      if (!row || typeof row !== 'object') return null;
      const item = row as Record<string, unknown>;
      const startValue = item.start_timestamp ?? item.start;
      const endValue = item.stop_timestamp ?? item.end;
      const dateValue = (value: unknown): string | null => {
        if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) { const date = new Date(Number(value) * 1000); return Number.isNaN(date.getTime()) ? null : date.toISOString(); }
        if (typeof value === 'string') { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toISOString(); }
        return null;
      };
      return { id: String(item.id ?? index), title: decode(item.title) ?? 'Program', description: decode(item.description), start: dateValue(startValue), end: dateValue(endValue) };
    }).filter((item): item is NonNullable<typeof item> => item !== null);
    return { items };
  });

  /** Normalized series detail (drill-down + player next-episode context). */
  app.get('/api/series/:seriesId', async (request) => {
    const seriesId = parseSafeIdParam((request.params as Record<string, unknown>).seriesId, 'series id');
    const session = requireSession(request);
    const signal = bindAbortToRequest(request).signal;

    const cached = session.catalog.seriesInfoById.get(seriesId);
    if (cached !== undefined) {
      return { series: cached.detail };
    }

    const raw = await session.client.fetchSeriesDetail(seriesId, signal);
    const detail = mapSeriesInfo(seriesId, raw);
    session.catalog.seriesInfoById.set(seriesId, {
      detail,
      seasons: detail.seasons,
      episodes: detail.episodes,
    });
    return { series: detail };
  });
}
