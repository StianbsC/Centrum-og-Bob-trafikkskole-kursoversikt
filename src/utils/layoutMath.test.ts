import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSequentialPages,
  clampRotationSeconds,
  computePageSize,
  computeResponsiveMetrics,
  getEffectiveViewport,
  getNextRotation,
  getPageSlice,
  getTotalPages,
  parseStoredRotation,
  parseStoredRotationSeconds,
} from './layoutMath.ts';
import type { GroupedCourse } from '../types/course.ts';

test('computeResponsiveMetrics adapts across 16:9, 9:16, narrow portrait, and short screens', () => {
  const fhd = computeResponsiveMetrics(1920, 1080);
  assert.equal(fhd.mode, 'wide-landscape');
  assert.equal(fhd.hideSpotlight, false);
  assert.equal(fhd.spotlightCount, 3);
  assert.equal(fhd.useCompactRowCard, false);

  const hd = computeResponsiveMetrics(1280, 720);
  assert.equal(hd.mode, 'wide-landscape');
  assert.equal(hd.hideSpotlight, false);
  assert.equal(hd.useCompactRowCard, false);

  const compact = computeResponsiveMetrics(1024, 768);
  assert.equal(compact.mode, 'compact-landscape');
  assert.equal(compact.useCompactRowCard, true);

  const vFhd = computeResponsiveMetrics(1080, 1920);
  assert.equal(vFhd.mode, 'portrait');
  assert.equal(vFhd.spotlightCount, 3);
  assert.equal(vFhd.useCompactRowCard, true);

  const vHd = computeResponsiveMetrics(720, 1280);
  assert.equal(vHd.mode, 'portrait');
  assert.equal(vHd.spotlightCount, 2);
  assert.equal(vHd.useCompactRowCard, true);

  const shortScreen = computeResponsiveMetrics(1280, 540);
  assert.equal(shortScreen.hideSpotlight, true);
  assert.equal(shortScreen.spotlightCount, 0);
});

test('computePageSize guarantees rows never crush or clip and always returns >= 1', () => {
  assert.equal(computePageSize(800, 84, 11), 8);
  assert.equal(computePageSize(480, 72, 9), 6); // 6*72 + 5*9 = 477 <= 478
  assert.equal(computePageSize(1300, 114, 12), 10);
  assert.equal(computePageSize(1800, 70, 8), 23); // Ultra-tall 5:20 displays pack > 16 rows
  assert.equal(computePageSize(40, 80, 10), 1);
  assert.equal(computePageSize(0, 80, 10), 1);
});

test('buildSequentialPages preserves exact chronological order with zero skips or duplicates', () => {
  const sampleCourses: GroupedCourse[] = Array.from({ length: 25 }, (_, i) => ({
    id: `course-${i}`,
    company: i % 3 === 0 ? 'Centrum' : 'BOB',
    date: `2027-01-${String((i % 28) + 1).padStart(2, '0')}`,
    time: '08:00 – 16:00',
    title:
      i % 5 === 0
        ? 'Etterutdanning utvidelse fra godstransport til persontransport - 1 dag'
        : `Kurs nummer ${i + 1}`,
    location: 'Borgeskogsvingen 3, 3160 Stokke',
    price: '2 000 kr',
    classes: ['C1', 'C'],
    slots: '3+',
    statusLabel: '3+ plasser',
    statusTone: 'open',
    isFull: false,
  }));

  for (const [w, h, availH] of [
    [1920, 1080, 760],
    [1080, 1920, 1220],
    [720, 1280, 720],
    [390, 844, 340],
  ]) {
    const metrics = computeResponsiveMetrics(w, h);
    const pages = buildSequentialPages(sampleCourses, availH, w - 40, metrics);
    assert.ok(pages.length >= 2);
    const flattenedIds = pages.flat().map((c) => c.id);
    assert.deepEqual(
      flattenedIds,
      sampleCourses.map((c) => c.id),
      `Mismatch for ${w}x${h}`,
    );
  }
});

test('pagination helpers wrap and slice cleanly', () => {
  const items = [1, 2, 3, 4, 5, 6, 7];
  assert.equal(getTotalPages(items.length, 3), 3);
  assert.deepEqual(getPageSlice(items, 0, 3), [1, 2, 3]);
  assert.deepEqual(getPageSlice(items, 2, 3), [7]);
  assert.deepEqual(getPageSlice(items, 3, 3), [1, 2, 3]);
  assert.deepEqual(getPageSlice(items, -1, 3), [7]);
});

test('screen rotation increments cleanly by 90 degrees and swaps viewport dimensions on quarter turns', () => {
  assert.equal(getNextRotation(0), 90);
  assert.equal(getNextRotation(90), 180);
  assert.equal(getNextRotation(180), 270);
  assert.equal(getNextRotation(270), 0);

  assert.equal(parseStoredRotation(null), 0);
  assert.equal(parseStoredRotation('90'), 90);
  assert.equal(parseStoredRotation('180'), 180);
  assert.equal(parseStoredRotation('270'), 270);
  assert.equal(parseStoredRotation('45'), 0);

  assert.deepEqual(getEffectiveViewport(1920, 1080, 0), { width: 1920, height: 1080 });
  assert.deepEqual(getEffectiveViewport(1920, 1080, 90), { width: 1080, height: 1920 });
  assert.deepEqual(getEffectiveViewport(1920, 1080, 180), { width: 1920, height: 1080 });
  assert.deepEqual(getEffectiveViewport(1920, 1080, 270), { width: 1080, height: 1920 });

  // Verify 16:9 TV rotated 90 degrees switches seamlessly to full portrait layout
  const rotatedViewport = getEffectiveViewport(1920, 1080, 90);
  const rotatedMetrics = computeResponsiveMetrics(rotatedViewport.width, rotatedViewport.height);
  assert.equal(rotatedMetrics.mode, 'portrait');
  assert.equal(rotatedMetrics.spotlightCount, 3);
});

test('rotation interval clamps safely within 3-120 seconds and parses stored values', () => {
  assert.equal(clampRotationSeconds(15), 15);
  assert.equal(clampRotationSeconds(1), 3);
  assert.equal(clampRotationSeconds(500), 120);
  assert.equal(clampRotationSeconds(Number.NaN), 10);

  assert.equal(parseStoredRotationSeconds(null), 10);
  assert.equal(parseStoredRotationSeconds(''), 10);
  assert.equal(parseStoredRotationSeconds('abc'), 10);
  assert.equal(parseStoredRotationSeconds('25'), 25);
  assert.equal(parseStoredRotationSeconds('2'), 3);
  assert.equal(parseStoredRotationSeconds('200'), 120);
});

test('16:9 scaled and browser-window viewports reserve accurate cqw row height so the bottom row never clips', () => {
  const scaled125 = computeResponsiveMetrics(1536, 864);
  assert.ok(scaled125.targetRowHeight >= 73);
  assert.equal(computePageSize(597, scaled125.targetRowHeight, scaled125.rowGap), 7);

  const hdPlus = computeResponsiveMetrics(1600, 900);
  assert.ok(hdPlus.targetRowHeight >= 75);
  assert.equal(computePageSize(627, hdPlus.targetRowHeight, hdPlus.rowGap), 7);

  const maximized1080 = computeResponsiveMetrics(1920, 960);
  assert.ok(maximized1080.targetRowHeight >= 75);
  assert.equal(computePageSize(675, maximized1080.targetRowHeight, maximized1080.rowGap), 8);
});

