import type { FastifyInstance, FastifyRequest } from 'fastify';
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
  return { items: await getStreamsCached(session, type, categoryId, signal) };
}

export async function catalogRoutes(app: FastifyInstance): Promise<void> {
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
