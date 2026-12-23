import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTabsHtml, processCourses } from './src/utils/tabsParser.ts';
import { FALLBACK_RAW_COURSES } from './src/data/fallbackCourses.ts';
import type { Company, GroupedCourse, RawCourse } from './src/types/course.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  process.env.npm_lifecycle_event === 'start';

// Fixed allowlisted TABSweb endpoints — never accept user-supplied URLs
const SOURCES: ReadonlyArray<{ company: Company; url: string }> = [
  { company: 'BOB', url: 'https://bobtrafikkskoletonsberg.no/kursoversikt' },
  { company: 'Centrum', url: 'https://tut-tut.no/kursoversikt' },
];

interface CachedPayload {
  courses: GroupedCourse[];
  fetchedAt: string;
  source: 'live' | 'fallback';
  counts: { BOB: number; Centrum: number };
  warnings: string[];
  expiresAt: number;
}

const CACHE_TTL_MS = 60 * 1000; // 60s server cache; bypassed immediately with ?refresh=1
let cache: CachedPayload | null = null;

async function fetchSource(company: Company, url: string): Promise<RawCourse[]> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'User-Agent': 'Kursoversikt-Signage/1.0 (+https://bobtrafikkskoletonsberg.no)',
      Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'nb-NO,nb;q=0.9,no;q=0.8',
      'Cache-Control': 'no-cache',
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`${company} svarte med status ${response.status}`);
  }

  const html = await response.text();
  return parseTabsHtml(html, company);
}

async function getLatestCourses(forceRefresh: boolean): Promise<CachedPayload> {
  const now = Date.now();
  if (!forceRefresh && cache && cache.expiresAt > now) {
    return cache;
  }

  const results = await Promise.allSettled(
    SOURCES.map((src) => fetchSource(src.company, src.url)),
  );

  const combinedRaw: RawCourse[] = [];
  const warnings: string[] = [];
  let succeeded = 0;

  results.forEach((result, idx) => {
    const src = SOURCES[idx];
    if (result.status === 'fulfilled' && result.value.length > 0) {
      succeeded += 1;
      combinedRaw.push(...result.value);
    } else {
      const msg =
        result.status === 'rejected'
          ? result.reason instanceof Error
            ? result.reason.message
            : 'Ukjent feil'
          : 'Fant ingen publiserte kurs på siden';
      warnings.push(`Kunne ikke hente oppdaterte kurs fra ${src.company}: ${msg}`);
      // Fill missing school from fallback snapshot so signage stays complete
      combinedRaw.push(
        ...FALLBACK_RAW_COURSES.filter((c) => c.company === src.company),
      );
    }
  });

  const grouped = processCourses(
    combinedRaw.length > 0 ? combinedRaw : FALLBACK_RAW_COURSES,
  );
  const bobCount = grouped.filter((c) => c.company === 'BOB').length;
  const centrumCount = grouped.filter((c) => c.company === 'Centrum').length;

  const payload: CachedPayload = {
    courses: grouped,
    fetchedAt: new Date().toISOString(),
    source: succeeded > 0 ? 'live' : 'fallback',
    counts: { BOB: bobCount, Centrum: centrumCount },
    warnings,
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
