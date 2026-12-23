import { FALLBACK_RAW_COURSES } from '../data/fallbackCourses.ts';
import type { Company, GroupedCourse, RawCourse } from '../types/course.ts';
import { parseTabsHtml, processCourses } from './tabsParser.ts';

// Fixed allowlisted TABSweb endpoints — never accept user-supplied URLs
export const COURSE_SOURCES: ReadonlyArray<{ company: Company; url: string }> = [
  { company: 'BOB', url: 'https://bobtrafikkskoletonsberg.no/kursoversikt' },
  { company: 'Centrum', url: 'https://tut-tut.no/kursoversikt' },
];

export interface CourseApiPayload {
  courses: GroupedCourse[];
  fetchedAt: string;
  source: 'live' | 'fallback';
  counts: { BOB: number; Centrum: number };
  warnings: string[];
}

async function fetchSingleSource(company: Company, url: string): Promise<RawCourse[]> {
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

/**
 * Fetches live courses from both BOB and Centrum TABSweb pages, fills any
 * unavailable or empty school from the built-in snapshot, and returns a
 * grouped, chronologically sorted payload.
 */
export async function fetchLiveCoursePayload(): Promise<CourseApiPayload> {
  const results = await Promise.allSettled(
    COURSE_SOURCES.map((src) => fetchSingleSource(src.company, src.url)),
  );

  const combinedRaw: RawCourse[] = [];
  const warnings: string[] = [];
  let succeeded = 0;

  results.forEach((result, idx) => {
    const src = COURSE_SOURCES[idx];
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

  return {
    courses: grouped,
    fetchedAt: new Date().toISOString(),
    source: succeeded > 0 ? 'live' : 'fallback',
    counts: { BOB: bobCount, Centrum: centrumCount },
    warnings,
  };
}
