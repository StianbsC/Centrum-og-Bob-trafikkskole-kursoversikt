import type { GroupedCourse } from '../types/course.ts';
import { sanitizeGroupedCourses } from './tabsParser.ts';

export interface CourseFetchResult {
  courses: GroupedCourse[];
  fetchedAt: string;
  source: 'live' | 'fallback';
  warnings: string[];
  transport: 'api' | 'static';
}

interface RawCoursesResponse {
  courses?: unknown;
  fetchedAt?: string;
  source?: 'live' | 'fallback';
  warnings?: string[];
}

interface ValidatedCoursesResponse {
  courses: GroupedCourse[];
  fetchedAt?: string;
  source?: 'live' | 'fallback';
  warnings?: string[];
}

function normalizeBaseUrl(baseUrl: string): string {
  if (!baseUrl) return './';
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
}

async function tryFetchJson(
  url: string,
  fetchImpl: typeof fetch,
): Promise<ValidatedCoursesResponse | null> {
  try {
    const response = await fetchImpl(url, { cache: 'no-store' });
    if (!response.ok) return null;
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('json')) return null;
    const data = (await response.json()) as RawCoursesResponse | null;
    if (!data || typeof data !== 'object') return null;
    const courses = sanitizeGroupedCourses(data.courses);
    if (courses.length === 0) return null;
    return {
      courses,
      fetchedAt: typeof data.fetchedAt === 'string' ? data.fetchedAt : undefined,
      source: data.source === 'live' ? 'live' : 'fallback',
      warnings: Array.isArray(data.warnings)
        ? data.warnings.filter((w): w is string => typeof w === 'string')
        : [],
    };
  } catch {
    return null;
  }
}

/**
 * Loads the latest courses seamlessly in both hosting modes:
 * 1. Express / Render / external API (`VITE_API_BASE_URL` or same-origin `/api/courses`)
 * 2. Static hosting such as GitHub Pages (`./courses.json`, refreshed via GitHub Actions)
 */
export async function fetchCoursesWithStaticFallback(options?: {
  forceRefresh?: boolean;
  apiBaseUrl?: string;
  baseUrl?: string;
  preferStatic?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<CourseFetchResult | null> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const fetchImpl = options?.fetchImpl ?? fetch;
  const apiBase = (options?.apiBaseUrl ?? '').trim().replace(/\/+$/, '');
  const basePath = normalizeBaseUrl(options?.baseUrl ?? './');

  if (!options?.preferStatic || apiBase) {
    const apiEndpoint = apiBase
      ? `${apiBase}/api/courses${forceRefresh ? '?refresh=1' : ''}`
      : `${basePath}api/courses${forceRefresh ? '?refresh=1' : ''}`;

    const apiData = await tryFetchJson(apiEndpoint, fetchImpl);
    if (apiData && Array.isArray(apiData.courses) && apiData.courses.length > 0) {
      return {
        courses: apiData.courses,
        fetchedAt: apiData.fetchedAt || new Date().toISOString(),
        source: apiData.source === 'live' ? 'live' : 'fallback',
        warnings: Array.isArray(apiData.warnings) ? apiData.warnings : [],
        transport: 'api',
      };
    }
  }

  // Static hosting (GitHub Pages): load cache-busted courses.json directly
  const staticEndpoint = `${basePath}courses.json?t=${Date.now()}`;
  const staticData = await tryFetchJson(staticEndpoint, fetchImpl);
  if (staticData && Array.isArray(staticData.courses) && staticData.courses.length > 0) {
    return {
      courses: staticData.courses,
      fetchedAt: staticData.fetchedAt || new Date().toISOString(),
      source: staticData.source === 'live' ? 'live' : 'fallback',
      warnings: Array.isArray(staticData.warnings) ? staticData.warnings : [],
      transport: 'static',
    };
  }

  return null;
}
