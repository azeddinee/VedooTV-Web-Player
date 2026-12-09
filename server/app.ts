import Fastify from 'fastify';
import cors from '@fastify/cors';
import { connectionRoutes, type RouteOptions } from './routes/connection';
import { catalogRoutes } from './routes/catalog';
import { playlistRoutes } from './routes/playlists';
import { playbackRoutes } from './routes/playback';
import { playlistExportRoutes } from './routes/playlist-export';
import { healthRoutes } from './routes/health';
import { vedootvRoutes } from './routes/vedootv';
import { isAppError, isAbortLikeError } from './xtream/errors';

export type AppOptions = RouteOptions;

export function buildApp(options: AppOptions) {
  const app = Fastify({ logger: false });

  // Development-only CORS. Production serves the SPA and API from one origin.
  if (process.env.NODE_ENV !== 'production') {
    void app.register(cors, { origin: true });
  }

  void app.register(healthRoutes);
  void app.register(vedootvRoutes, {
    allowPrivateHosts: options.allowPrivateHosts,
    allowInsecureTls: options.allowInsecureTls,
  });
  void app.register(connectionRoutes, {
    allowPrivateHosts: options.allowPrivateHosts,
    allowInsecureTls: options.allowInsecureTls,
  });
  void app.register(catalogRoutes, { allowPrivateHosts: options.allowPrivateHosts });
  if (process.env.ALLOW_DIRECT_XTREAM_CONNECTIONS === '1') {
    void app.register(playlistRoutes, {
      allowPrivateHosts: options.allowPrivateHosts,
      allowInsecureTls: options.allowInsecureTls,
    });
    void app.register(playlistExportRoutes);
  }
  void app.register(playbackRoutes, {
    allowPrivateHosts: options.allowPrivateHosts,
    allowInsecureTls: options.allowInsecureTls,
  });

  // Central error mapping shared by every route plugin.
  app.setErrorHandler((error, _request, reply) => {
    const err = error as Error;
    if (isAbortLikeError(error) || err.name === 'RequestAbortedError') {
      reply.code(499);
      return null; // Caller already gone; nothing to render.
    }
    if (isAppError(error)) {
      reply.code(error.httpStatus);
      return { error: { code: error.code, message: error.message } };
    }
    // Unexpected failures are logged without request bodies to avoid leaks.
    console.error('[api] unexpected error:', err?.message ?? String(error));
    reply.code(500);
    return { error: { code: 'UNKNOWN', message: 'Unexpected server error.' } };
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404);
    return { error: { code: 'NOT_FOUND', message: 'Unknown endpoint.' } };
  });

  return app;
}
