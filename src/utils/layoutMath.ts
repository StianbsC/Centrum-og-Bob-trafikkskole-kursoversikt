import type { GroupedCourse, ResponsiveMetrics } from '../types/course.ts';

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
      viewportWidth >= 980 ? 86 : viewportWidth >= 680 ? 82 : 92;
    const rowGap = viewportWidth >= 980 ? 11 : 9;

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
    // 6-column wide landscape row cards (uniform height per row)
    const targetRowHeight =
      viewportHeight >= 1000 ? 78 : viewportHeight >= 820 ? 72 : 66;
    const rowGap = viewportHeight >= 1000 ? 10 : 8;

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

  // Compact landscape (<1180px wide): spacious 4-column card layout so titles never truncate
  const targetRowHeight = viewportHeight >= 760 ? 86 : 80;
  const rowGap = 8;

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
  const safeRowHeight = Math.max(56, targetRowHeightPx);
  const safeGap = Math.max(4, rowGapPx);
  const usable = Math.max(0, availableHeightPx - 4);
  const count = Math.floor((usable + safeGap) / (safeRowHeight + safeGap));
  return Math.max(1, Math.min(16, count));
}

/**
 * Estimates the rendered pixel height of a single course row card based on
 * container width and wrapping behavior so multi-line titles never overflow.
 */
export function estimateRowHeight(
  course: GroupedCourse,
  metrics: ResponsiveMetrics,
  containerWidthPx: number,
): number {
  if (!metrics.useCompactRowCard) {
    // Wide landscape 6-column rows are single-line truncated titles + 1-line location
    return metrics.targetRowHeight;
  }

  // Compact / portrait card: estimate center column width (minus stripe, date, optional logo col, price col)
  const effectiveWidth = Math.max(240, containerWidthPx || 720);
  const dateColWidth = Math.min(140, Math.max(86, effectiveWidth * 0.15));
  const logoColWidth = effectiveWidth >= 640 ? Math.min(126, Math.max(94, effectiveWidth * 0.115)) : 0;
  const priceColWidth = Math.min(148, Math.max(96, effectiveWidth * 0.17));
  const centerWidth = Math.max(
    110,
    effectiveWidth - 8 - dateColWidth - logoColWidth - priceColWidth - 32,
  );

  // Average bold character width at clamp(0.86rem..1.16rem)
  const approxCharPx = effectiveWidth >= 900 ? 9.6 : effectiveWidth >= 600 ? 8.6 : 7.8;
  const charsPerLine = Math.max(12, Math.floor(centerWidth / approxCharPx));
  const titleLines = Math.max(1, Math.ceil(course.title.length / charsPerLine));

  // Estimate if meta pills + location wrap onto a 2nd meta line (logo is inline only on < 640px)
  const inlineLogoChars = effectiveWidth < 640 ? 12 : 0;
  const metaTextLen =
    inlineLogoChars +
    course.classes.join(' · ').length +
    course.location.length +
    8;
  const metaCharsPerLine = Math.max(18, Math.floor(centerWidth / 7.2));
  const metaLines = Math.max(1, Math.ceil(metaTextLen / metaCharsPerLine));

  const extraTitleHeight = Math.max(0, titleLines - 1) * 24;
  const extraMetaHeight = Math.max(0, metaLines - 1) * 24;

  return metrics.targetRowHeight + extraTitleHeight + extraMetaHeight;
}

/**
 * Builds deterministic, strictly sequential pages of courses that fit comfortably
 * inside the measured container height. Every course appears exactly once in exact
 * chronological order — never skipped, duplicated, or reshuffled mid-rotation.
 */
export function buildSequentialPages(
  courses: GroupedCourse[],
  availableHeightPx: number,
  containerWidthPx: number,
  metrics: ResponsiveMetrics,
): GroupedCourse[][] {
  if (courses.length === 0) return [];

  const safeHeight = Math.max(80, availableHeightPx - 6);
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
