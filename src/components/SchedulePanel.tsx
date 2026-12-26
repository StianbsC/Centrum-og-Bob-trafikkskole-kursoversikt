import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { GroupedCourse, ResponsiveMetrics } from '../types/course.ts';
import { buildSequentialPages } from '../utils/layoutMath.ts';
import type { LogoConfig } from './BrandLogos.tsx';
import { DrivingCarProgressBar } from './DrivingCarProgressBar.tsx';
import { ScheduleRowCard } from './ScheduleRowCard.tsx';

const PAGE_STORAGE_KEY = 'kursoversikt_page_index';

function readStoredPage(key: string): number {
  try {
    const parsed = Number.parseInt(window.localStorage.getItem(key) ?? '', 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore privacy mode / quota errors
  }
}

interface SchedulePanelProps {
  courses: GroupedCourse[];
  metrics: ResponsiveMetrics;
  logoConfig: LogoConfig;
  rotationIntervalMs: number;
  isPaused: boolean;
  onTogglePause: () => void;
  onRotateScreen: () => void;
  navCommand: { delta: number; seq: number } | null;
  onPageMetaChange: (currentPage: number, totalPages: number) => void;
  onOpenSettings: () => void;
  isSettingsOpen: boolean;
  isSyncing: boolean;
}

export function SchedulePanel({
  courses,
  metrics,
  logoConfig,
  rotationIntervalMs,
  isPaused,
  onTogglePause,
  onRotateScreen,
  navCommand,
  onPageMetaChange,
  onOpenSettings,
  isSettingsOpen,
  isSyncing,
}: SchedulePanelProps) {
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const rowsWrapperRef = useRef<HTMLDivElement | null>(null);
  const calibratedWideSigRef = useRef<string>('');
  const prevPageIndexRef = useRef<number | null>(null);
  const remainingMsRef = useRef<number>(rotationIntervalMs);
  const intervalMsRef = useRef<number>(rotationIntervalMs);
  intervalMsRef.current = rotationIntervalMs;

  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 900,
    height: 520,
  });
  const [pageIndex, setPageIndex] = useState<number>(() => readStoredPage(PAGE_STORAGE_KEY));
  const [cycleKey, setCycleKey] = useState<number>(0);

  // Defer localStorage write until after the 220ms page transition completes so slow eMMC/SD storage never stalls a frame
  useEffect(() => {
    const id = window.setTimeout(() => {
      saveStorage(PAGE_STORAGE_KEY, String(pageIndex));
    }, 450);
    return () => window.clearTimeout(id);
  }, [pageIndex]);

  // Measure the actual available pixel dimensions of the schedule container via ResizeObserver
  useLayoutEffect(() => {
    const el = listContainerRef.current;
    if (!el) return;

    const updateSize = (w: number, h: number) => {
      const nextW = Math.floor(w);
      const nextH = Math.floor(h);
      if (nextH <= 0) return;
      setContainerSize((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH },
      );
    };

    updateSize(el.clientWidth, el.clientHeight);

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          updateSize(entry.contentRect.width, entry.contentRect.height);
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }

    const onResize = () => updateSize(el.clientWidth, el.clientHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [calibration, setCalibration] = useState<{
    sig: string;
    measuredWideRowH: number;
    slackPx: number;
  }>({ sig: '', measuredWideRowH: 0, slackPx: 0 });

  const layoutSig = `${containerSize.width}x${containerSize.height}:${metrics.mode}:${metrics.targetRowHeight}:${metrics.rowGap}`;
  const activeMeasuredWideRowH =
    calibration.sig === layoutSig ? calibration.measuredWideRowH : 0;
  const activeSlackPx = calibration.sig === layoutSig ? calibration.slackPx : 0;

  const effectiveMetrics = useMemo<ResponsiveMetrics>(() => {
    if (metrics.useCompactRowCard || activeMeasuredWideRowH <= metrics.targetRowHeight) {
      return metrics;
    }
    return { ...metrics, targetRowHeight: activeMeasuredWideRowH };
  }, [metrics, activeMeasuredWideRowH]);

  const effectiveAvailableHeight = Math.max(80, containerSize.height - activeSlackPx);

  // Pre-compute strictly sequential, non-overlapping pages that fit containerSize cleanly
  const pages = useMemo(
    () =>
      buildSequentialPages(
        courses,
        effectiveAvailableHeight,
        containerSize.width,
        effectiveMetrics,
      ),
    [courses, effectiveAvailableHeight, containerSize.width, effectiveMetrics],
  );

  const totalPages = Math.max(1, pages.length);
  const safePageIndex = ((pageIndex % totalPages) + totalPages) % totalPages;
  const visibleRows = pages[safePageIndex] ?? [];

  // Synchronous pre-paint DOM guard: measures row height once per layout signature and
  // avoids expensive per-row reflow queries on subsequent page flips when content already fits.
  useLayoutEffect(() => {
    const el = listContainerRef.current;
    if (!el || visibleRows.length <= 1) return;

    const alreadyCalibratedWide =
      !metrics.useCompactRowCard && calibratedWideSigRef.current === layoutSig;

    // Fast path: single integer scrollHeight check skips all getBoundingClientRect calls
    // on normal page transitions when everything fits cleanly.
    const fastOverflow = el.scrollHeight - el.clientHeight;
    if (alreadyCalibratedWide && fastOverflow <= 1) {
      return;
    }

    const listRect = el.getBoundingClientRect();
    if (listRect.height <= 0) return;

    const rowEls = el.querySelectorAll<HTMLElement>('[data-testid="schedule-row"]');
    if (rowEls.length <= 1) return;

    let nextWideRowH = activeMeasuredWideRowH;
    if (!metrics.useCompactRowCard && !alreadyCalibratedWide) {
      let maxActualH = 0;
      rowEls.forEach((row) => {
        const h = row.getBoundingClientRect().height;
        if (h > maxActualH) maxActualH = h;
      });
      const ceiled = Math.ceil(maxActualH);
      if (ceiled > effectiveMetrics.targetRowHeight) {
        nextWideRowH = ceiled;
      } else {
        calibratedWideSigRef.current = layoutSig;
      }
    }

    if (nextWideRowH !== activeMeasuredWideRowH) {
      setCalibration({
        sig: layoutSig,
        measuredWideRowH: nextWideRowH,
        slackPx: activeSlackPx,
      });
      return;
    }

    const lastRect = rowEls[rowEls.length - 1].getBoundingClientRect();
    const overflowPx = Math.max(lastRect.bottom - listRect.bottom, fastOverflow);

    if (overflowPx > 0.5 && activeSlackPx < containerSize.height * 0.5) {
      const bump = Math.ceil(overflowPx) + 2;
      setCalibration({
        sig: layoutSig,
        measuredWideRowH: activeMeasuredWideRowH,
        slackPx: activeSlackPx + bump,
      });
    }
  }, [
    layoutSig,
    activeMeasuredWideRowH,
    activeSlackPx,
    effectiveMetrics.targetRowHeight,
    metrics.useCompactRowCard,
    containerSize.height,
    visibleRows,
  ]);

  // Lightweight GPU-only fade transition without remounting row DOM nodes or logos
  useEffect(() => {
    const prev = prevPageIndexRef.current;
    prevPageIndexRef.current = safePageIndex;
    if (prev === null || prev === safePageIndex) return;

    const wrapper = rowsWrapperRef.current;
    if (!wrapper || typeof wrapper.animate !== 'function') return;

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const anim = wrapper.animate(
      [{ opacity: 0.35 }, { opacity: 1 }],
      {
        duration: 180,
        easing: 'ease-out',
      },
    );
    return () => anim.cancel();
  }, [safePageIndex]);

  const totalPagesRef = useRef(totalPages);
  totalPagesRef.current = totalPages;

  useEffect(() => {
    onPageMetaChange(safePageIndex + 1, totalPages);
  }, [safePageIndex, totalPages, onPageMetaChange]);

  // Reset countdown and progress bar cleanly whenever operator changes the interval
  useEffect(() => {
    remainingMsRef.current = rotationIntervalMs;
    setCycleKey((k) => k + 1);
  }, [rotationIntervalMs]);

  // Respond to prev/next navigation triggered from inside the settings modal
  useEffect(() => {
    if (!navCommand) return;
    const total = totalPagesRef.current;
    remainingMsRef.current = intervalMsRef.current;
    setPageIndex((prev) => (prev + navCommand.delta + total) % total);
    setCycleKey((k) => k + 1);
  }, [navCommand]);

  // Keyboard shortcuts for TV remotes / reception keyboards
  useEffect(() => {
    if (isSettingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const total = totalPagesRef.current;
        remainingMsRef.current = intervalMsRef.current;
        setPageIndex((prev) => (prev + 1) % total);
        setCycleKey((k) => k + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const total = totalPagesRef.current;
        remainingMsRef.current = intervalMsRef.current;
        setPageIndex((prev) => (prev - 1 + total) % total);
        setCycleKey((k) => k + 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        onTogglePause();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onRotateScreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen, onRotateScreen, onTogglePause]);

  // Clockwork-regular customizable auto-rotation timer with accurate pause/resume
  const shouldAutoRotate = !isPaused && !isSettingsOpen && totalPages > 1;

  useEffect(() => {
    if (!shouldAutoRotate) {
      return;
    }

    let fired = false;
    const startedAt = Date.now();
    const delay = Math.min(rotationIntervalMs, Math.max(100, remainingMsRef.current));

    const id = window.setTimeout(() => {
      fired = true;
      remainingMsRef.current = intervalMsRef.current;
      const total = totalPagesRef.current;
      setPageIndex((prev) => (prev + 1) % total);
      setCycleKey((k) => k + 1);
    }, delay);

    return () => {
      window.clearTimeout(id);
      // Only preserve partial remaining time if interrupted (paused / modal opened) before firing
      if (!fired) {
        const elapsed = Date.now() - startedAt;
        remainingMsRef.current = Math.max(100, delay - elapsed);
      }
    };
  }, [shouldAutoRotate, cycleKey, rotationIntervalMs]);

  return (
    <section
      aria-label="Kommende datoer"
      data-testid="schedule-panel"
      className="flex-1 min-w-0 min-h-0 flex flex-col gap-[clamp(8px,1.1cqh,14px)]"
    >
      {/* Panel header & subtle controls */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 @[640px]:gap-3.5 min-w-0 flex-wrap">
          <h2 className="text-[clamp(0.96rem,1.4cqw,1.38rem)] font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            Kommende datoer
          </h2>
          <span
            data-testid="page-indicator"
            className="text-[clamp(0.72rem,0.95cqw,0.92rem)] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap"
          >
            Side {safePageIndex + 1} av {totalPages}
          </span>
          {totalPages > 1 && totalPages <= 12 && (
            <div
              className="hidden @[640px]:flex items-center gap-1.5"
              aria-hidden="true"
            >
              {Array.from({ length: totalPages }, (_, idx) => {
                const active = idx === safePageIndex;
                return (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-colors duration-200 ${
                      active
                        ? 'w-5 bg-[#F5B400]'
                        : 'w-1.5 bg-slate-300 dark:bg-slate-700'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Single discreet settings trigger for reception staff — keeps the ad screen clutter-free */}
        <button
          type="button"
          onClick={onOpenSettings}
          data-testid="open-settings-btn"
          aria-label="Skjerminnstillinger"
          title="Skjerminnstillinger"
          className="shrink-0 flex items-center justify-center w-8 h-8 @[640px]:w-9 @[640px]:h-9 rounded-xl bg-white/70 dark:bg-[#111827]/70 border border-slate-200/70 dark:border-slate-800/70 text-slate-500 dark:text-slate-400 opacity-45 hover:opacity-100 hover:bg-white dark:hover:bg-[#111827] hover:text-slate-900 dark:hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#F5B400] transition"
        >
          <SlidersHorizontal
            className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
          />
        </button>
      </div>

      {/* Measured dynamic schedule list container — isolated paint/layout containment for low-power displays */}
      <div
        ref={listContainerRef}
        data-testid="schedule-list-container"
        data-page-size={visibleRows.length}
        className="flex-1 min-h-0 overflow-hidden flex flex-col [contain:layout_style_paint]"
      >
        {visibleRows.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-8 text-center">
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              Ingen kommende kurs funnet
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Åpne data-innstillingene for å oppdatere fra BOB og Centrum eller laste inn kursdata.
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="mt-4 px-4 py-2 rounded-xl bg-[#F5B400] text-[#18181B] font-bold text-sm hover:brightness-95 transition"
            >
              Oppdater kursdata
            </button>
          </div>
        ) : (
          <div
            ref={rowsWrapperRef}
            className="flex flex-col will-change-[opacity]"
            style={{ gap: `${metrics.rowGap}px` }}
          >
            {visibleRows.map((course, idx) => (
              <ScheduleRowCard
                key={idx}
                course={course}
                compactCard={metrics.useCompactRowCard}
                logoConfig={logoConfig}
              />
            ))}
          </div>
        )}
      </div>

      {/* Animated driving-school car progress bar synchronized to the rotation interval */}
      <DrivingCarProgressBar
        cycleKey={cycleKey}
        rotationIntervalMs={rotationIntervalMs}
        shouldAutoRotate={shouldAutoRotate}
        hasMultiplePages={totalPages > 1}
      />
    </section>
  );
}
