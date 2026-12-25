import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchCoursesWithStaticFallback } from './courseFetcher.ts';
import type { GroupedCourse } from '../types/course.ts';

const SAMPLE_COURSE: GroupedCourse = {
  id: 'bob-1',
  company: 'BOB',
  date: '2027-01-05',
  time: '13:30 – 15:45',
  title: 'Grunnkurs tyngre kjøretøy',
  location: 'Borgeskogsvingen 3, 3160 Stokke',
  price: '1 900 kr',
  classes: ['C1', 'C'],
  slots: '3+',
  statusLabel: '3+ plasser',
  statusTone: 'open',
  isFull: false,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('uses live Express /api/courses when available (Render / AI Studio)', async () => {
  const seenUrls: string[] = [];
  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seenUrls.push(url);
    return jsonResponse({
      courses: [SAMPLE_COURSE],
      fetchedAt: '2027-01-01T10:00:00.000Z',
      source: 'live',
      warnings: [],
    });
  }) as typeof fetch;

  const result = await fetchCoursesWithStaticFallback({
    forceRefresh: true,
    baseUrl: '/',
    fetchImpl: mockFetch,
  });

  assert.ok(result);
  assert.equal(result.transport, 'api');
  assert.equal(result.source, 'live');
  assert.equal(result.courses.length, 1);
  assert.deepEqual(seenUrls, ['/api/courses?refresh=1']);
});

test('falls back cleanly to static courses.json on GitHub Pages subpath when /api/courses returns 404 HTML', async () => {
  const seenUrls: string[] = [];
  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    seenUrls.push(url);
    if (url.includes('/api/courses')) {
      return new Response('<html>404 Not Found</html>', {
        status: 404,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    return jsonResponse({
      courses: [SAMPLE_COURSE],
      fetchedAt: '2027-01-01T11:00:00.000Z',
      source: 'live',
      warnings: [],
    });
  }) as typeof fetch;

  const result = await fetchCoursesWithStaticFallback({
    baseUrl: './',
    fetchImpl: mockFetch,
  });

  assert.ok(result);
  assert.equal(result.transport, 'static');
  assert.equal(result.source, 'live');
  assert.equal(seenUrls.length, 2);
  assert.equal(seenUrls[0], './api/courses');
  assert.ok(seenUrls[1].startsWith('./courses.json?t='));
});

test('supports external VITE_API_BASE_URL for split frontend/backend hosting', async () => {
  const seenUrls: string[] = [];
  const mockFetch = (async (input: string | URL | Request) => {
    seenUrls.push(String(input));
    return jsonResponse({
      courses: [SAMPLE_COURSE],
      fetchedAt: '2027-01-01T12:00:00.000Z',
      source: 'live',
      warnings: [],
    });
  }) as typeof fetch;

  const result = await fetchCoursesWithStaticFallback({
    apiBaseUrl: 'https://kurs-api.onrender.com/',
    fetchImpl: mockFetch,
  });

  assert.ok(result);
  assert.equal(result.transport, 'api');
  assert.deepEqual(seenUrls, ['https://kurs-api.onrender.com/api/courses']);
});

test('returns null cleanly when both API and static snapshot are unavailable', async () => {
  const mockFetch = (async () => {
    throw new Error('offline');
  }) as typeof fetch;

  const result = await fetchCoursesWithStaticFallback({
    fetchImpl: mockFetch,
  });
  assert.equal(result, null);
});

test('rejects malformed course arrays from API and falls back cleanly to static snapshot', async () => {
  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes('/api/courses')) {
      return jsonResponse({
        courses: [null, { bad: 1 }, { date: '2027-02-31', title: 'Invalid' }],
        source: 'live',
      });
    }
    return jsonResponse({
      courses: [SAMPLE_COURSE],
      source: 'fallback',
    });
  }) as typeof fetch;

  const result = await fetchCoursesWithStaticFallback({
    baseUrl: '/',
    fetchImpl: mockFetch,
  });
  assert.ok(result);
  assert.equal(result.transport, 'static');
  assert.equal(result.courses.length, 1);
  assert.equal(result.courses[0].title, SAMPLE_COURSE.title);
});

