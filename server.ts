import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { processCourses } from './src/utils/tabsParser.ts';
import { FALLBACK_RAW_COURSES } from './src/data/fallbackCourses.ts';
import {
  fetchLiveCoursePayload,
  type CourseApiPayload,
} from './src/utils/liveSources.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  process.env.npm_lifecycle_event === 'start';

interface CachedPayload extends CourseApiPayload {
  expiresAt: number;
}

const CACHE_TTL_MS = 60 * 1000; // 60s server cache; bypassed immediately with ?refresh=1
let cache: CachedPayload | null = null;

async function getLatestCourses(forceRefresh: boolean): Promise<CachedPayload> {
  const now = Date.now();
  if (!forceRefresh && cache && cache.expiresAt > now) {
    return cache;
  }

  const data = await fetchLiveCoursePayload();
  const payload: CachedPayload = {
    ...data,
    expiresAt: now + CACHE_TTL_MS,
  };

  cache = payload;
  return payload;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Live course sync endpoint fetching both BOB and Centrum TABSweb pages
  app.get('/api/courses', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    try {
      const forceRefresh =
        req.query.refresh === '1' || req.query.refresh === 'true';
      const data = await getLatestCourses(forceRefresh);
      res.json({
        courses: data.courses,
        fetchedAt: data.fetchedAt,
        source: data.source,
        counts: data.counts,
        warnings: data.warnings,
      });
    } catch (error) {
      const fallback = processCourses(FALLBACK_RAW_COURSES);
      res.status(200).json({
        courses: fallback,
        fetchedAt: new Date().toISOString(),
        source: 'fallback',
        counts: {
          BOB: fallback.filter((c) => c.company === 'BOB').length,
          Centrum: fallback.filter((c) => c.company === 'Centrum').length,
        },
        warnings: [
          error instanceof Error
            ? error.message
            : 'Midlertidig feil ved henting av kurs.',
        ],
      });
    }
  });

  if (!IS_PROD) {
    if (process.env.DISABLE_HMR === 'true') {
      const noHmrViteClient = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`;
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(noHmrViteClient);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kursoversikt server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
