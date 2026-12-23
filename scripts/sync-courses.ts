import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FALLBACK_RAW_COURSES } from '../src/data/fallbackCourses.ts';
import { fetchLiveCoursePayload, type CourseApiPayload } from '../src/utils/liveSources.ts';
import { processCourses } from '../src/utils/tabsParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  let payload: CourseApiPayload;
  try {
    payload = await fetchLiveCoursePayload();
  } catch (err) {
    const fallback = processCourses(FALLBACK_RAW_COURSES);
    payload = {
      courses: fallback,
      fetchedAt: new Date().toISOString(),
      source: 'fallback',
      counts: {
        BOB: fallback.filter((c) => c.company === 'BOB').length,
        Centrum: fallback.filter((c) => c.company === 'Centrum').length,
      },
      warnings: [
        err instanceof Error
          ? err.message
          : 'Midlertidig feil ved henting av live kursdata.',
      ],
    };
  }

  const outPath = path.resolve(__dirname, '..', 'public', 'courses.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  console.log(
    `Synced ${payload.courses.length} courses (BOB: ${payload.counts.BOB}, Centrum: ${payload.counts.Centrum}, source: ${payload.source}) -> public/courses.json`,
  );
  if (payload.warnings.length > 0) {
    console.warn('Warnings:', payload.warnings.join(' | '));
  }
}

main();
