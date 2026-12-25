import type { GroupedCourse, ResponsiveMetrics } from '../types/course.ts';

export type ScreenRotation = 0 | 90 | 180 | 270;

export function getNextRotation(current: ScreenRotation): ScreenRotation {
  return (((current + 90) % 360) as ScreenRotation);
}

export function parseStoredRotation(raw: string | null): ScreenRotation {
  if (raw === '90') return 90;
  if (raw === '180') return 180;
  if (raw === '270') return 270;
  return 0;
}

export function getEffectiveViewport(
  viewportWidth: number,
  viewportHeight: number,
  rotation: ScreenRotation,
): { width: number; height: number } {
  if (rotation === 90 || rotation === 270) {
    return { width: viewportHeight, height: viewportWidth };
  }
  return { width: viewportWidth, height: viewportHeight };
}

export const DEFAULT_ROTATION_SECONDS = 10;
export const MIN_ROTATION_SECONDS = 3;
export const MAX_ROTATION_SECONDS = 120;

export function clampRotationSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return DEFAULT_ROTATION_SECONDS;
  }
  return Math.min(
    MAX_ROTATION_SECONDS,
    Math.max(MIN_ROTATION_SECONDS, Math.round(seconds)),
  );
}

export function parseStoredRotationSeconds(raw: string | null): number {
  if (!raw) return DEFAULT_ROTATION_SECONDS;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed)) return DEFAULT_ROTATION_SECONDS;
  return clampRotationSeconds(parsed);
}

/**
 * Determines layout mode, spotlight visibility/count, card format,
 * and comfortable row height for any monitor aspect ratio (16:9, 9:16, ultra-wide, short).
 */
export function computeResponsiveMetrics(
  viewportWidth: number,
  viewportHeight: number,
): ResponsiveMetrics {
  const isPortrait = viewportHeight > viewportWidth;
  const hideSpotlight = viewportHeight <= 580;

  if (isPortrait) {
    const spotlightCount = viewportWidth <= 820 ? 2 : 3;
    const targetRowHeight =
      viewportWidth >= 980
        ? 75
        : viewportWidth >= 820
          ? 71
          : viewportWidth >= 640
            ? 68
            : 67;
    const rowGap = viewportWidth >= 980 ? 9 : viewportWidth >= 640 ? 8 : 7;

    return {
      mode: 'portrait',
      isPortrait: true,
      isWideLandscape: false,
      isCompactLandscape: false,
      hideSpotlight,
      spotlightCount: hideSpotlight ? 0 : spotlightCount,
      useCompactRowCard: true,
      targetRowHeight,
      rowGap,
    };
  }

  // Landscape (16:9, 16:10, 4:3, etc.)
  const isWideLandscape = viewportWidth >= 1180;
  const isCompactLandscape = !isWideLandscape;

  if (isWideLandscape) {
    // Wide landscape row typography scales with cqw (viewportWidth), so targetRowHeight
    // must track viewportWidth rather than viewportHeight to prevent bottom-row clipping
    // on scaled 16:9 displays (e.g. 1536x864, 1600x900, or maximized 1920x960 browsers).
    const targetRowHeight =
      viewportWidth >= 1560
        ? 75
        : viewportWidth >= 1480
          ? 73
          : viewportWidth >= 1400
            ? 70
            : 68;
    const rowGap = viewportHeight >= 1000 ? 9 : 7;

    return {
      mode: 'wide-landscape',
      isPortrait: false,
      isWideLandscape: true,
      isCompactLandscape: false,
      hideSpotlight,
      spotlightCount: hideSpotlight ? 0 : 3,
      useCompactRowCard: false,
      targetRowHeight,
      rowGap,
    };
  }

  // Compact landscape (<1180px wide): spacious wrapping card layout so titles never truncate
  const targetRowHeight = viewportHeight >= 760 ? 74 : 68;
  const rowGap = 7;

  return {
    mode: 'compact-landscape',
    isPortrait: false,
    isWideLandscape: false,
    isCompactLandscape: true,
    hideSpotlight,
    spotlightCount: hideSpotlight ? 0 : viewportWidth >= 820 ? 3 : 2,
    useCompactRowCard: true,
    targetRowHeight,
    rowGap,
  };
}

/**
 * Dynamically calculates how many uniform-height course rows fit comfortably
 * inside the actual measured pixel height of the schedule container.
 */
export function computePageSize(
  availableHeightPx: number,
  targetRowHeightPx: number,
  rowGapPx: number,
): number {
  if (!Number.isFinite(availableHeightPx) || availableHeightPx <= 0) {
    return 1;
  }
  const safeRowHeight = Math.max(54, targetRowHeightPx);
  const safeGap = Math.max(4, rowGapPx);
  const usable = Math.max(0, availableHeightPx - 2);
  const count = Math.floor((usable + safeGap) / (safeRowHeight + safeGap));
  return Math.max(1, Math.min(50, count));
}

/**
 * Estimates the rendered pixel height of a single course row card based on
 * container width and wrapping behavior so pages pack tightly without clipping.
 */
export function estimateRowHeight(
  course: GroupedCourse,
  metrics: ResponsiveMetrics,
  containerWidthPx: number,
): number {
  if (!metrics.useCompactRowCard) {
    // Wide landscape rows are single-line truncated titles + 1-line location
    return metrics.targetRowHeight;
  }

  const effectiveWidth = Math.max(240, containerWidthPx || 720);
  const hasDedicatedLogoCol = effectiveWidth >= 640;
  const dateColWidth = Math.min(140, Math.max(86, effectiveWidth * 0.15));
  const logoColWidth = hasDedicatedLogoCol
    ? Math.min(126, Math.max(94, effectiveWidth * 0.115))
    : 0;
  const priceColWidth = Math.min(148, Math.max(92, effectiveWidth * 0.165));
  const horizPadding = hasDedicatedLogoCol ? 32 : 18;
  const centerWidth = Math.max(
    110,
    effectiveWidth - 8 - dateColWidth - logoColWidth - priceColWidth - horizPadding,
  );

  // Average bold character width at clamp(0.86rem..1.16rem)
  const approxCharPx = effectiveWidth >= 960 ? 9.4 : effectiveWidth >= 640 ? 7.6 : 7.3;
  const charsPerLine = Math.max(12, Math.floor(centerWidth / approxCharPx));
  const titleLines = Math.max(1, Math.ceil(course.title.length / charsPerLine));

  // Metadata row: on >= 640px logo sits in its own column; on < 640px logo sits inline
  const classStr = course.classes.join(' · ');
  const classPillPx = classStr ? classStr.length * 6.4 + 22 : 0;
  const locPx = course.location ? course.location.length * 6.4 + 22 : 0;
  const inlineLogoPx = hasDedicatedLogoCol ? 0 : 74;
  const totalMetaPx = inlineLogoPx + classPillPx + locPx + 14;
  const metaLines = Math.max(1, Math.ceil(totalMetaPx / Math.max(100, centerWidth)));

  const lineH = effectiveWidth >= 960 ? 25 : effectiveWidth >= 640 ? 21 : 22;
  const metaLineH = hasDedicatedLogoCol ? 20 : 25;
  const inlineLogoExtra = hasDedicatedLogoCol ? 0 : 12;
  const extraTitleHeight = Math.max(0, titleLines - 1) * lineH;
  const extraMetaHeight = Math.max(0, metaLines - 1) * metaLineH;

  return metrics.targetRowHeight + inlineLogoExtra + extraTitleHeight + extraMetaHeight;
}

/**
 * Builds deterministic, strictly sequential pages of courses that fill the
 * available container height without clipping. Every course appears exactly once
 * in chronological order — never skipped, duplicated, or reshuffled mid-rotation.
 */
export function buildSequentialPages(
  courses: GroupedCourse[],
  availableHeightPx: number,
  containerWidthPx: number,
  metrics: ResponsiveMetrics,
): GroupedCourse[][] {
  if (courses.length === 0) return [];

  const safeHeight = Math.max(80, availableHeightPx - 2);
  const gap = Math.max(4, metrics.rowGap);

  if (!metrics.useCompactRowCard) {
    const pageSize = computePageSize(availableHeightPx, metrics.targetRowHeight, gap);
    const pages: GroupedCourse[][] = [];
    for (let i = 0; i < courses.length; i += pageSize) {
      pages.push(courses.slice(i, i + pageSize));
    }
    return pages;
  }

  const pages: GroupedCourse[][] = [];
  let currentPage: GroupedCourse[] = [];
  let currentHeight = 0;

  for (const course of courses) {
    const rowH = estimateRowHeight(course, metrics, containerWidthPx);
    const needed = currentPage.length === 0 ? rowH : currentHeight + gap + rowH;

    if (currentPage.length > 0 && needed > safeHeight) {
      pages.push(currentPage);
      currentPage = [course];
      currentHeight = rowH;
    } else {
      currentPage.push(course);
      currentHeight = needed;
    }
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages;
}

export function getTotalPages(totalItems: number, pageSize: number): number {
  if (totalItems <= 0) return 1;
  return Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
}

export function getPageSlice<T>(
  items: T[],
  pageIndex: number,
  pageSize: number,
): T[] {
  const safeSize = Math.max(1, pageSize);
  const totalPages = getTotalPages(items.length, safeSize);
  const clampedPage = ((pageIndex % totalPages) + totalPages) % totalPages;
  const start = clampedPage * safeSize;
  return items.slice(start, start + safeSize);
}
