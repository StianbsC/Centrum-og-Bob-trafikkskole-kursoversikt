import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Moon,
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import type { GroupedCourse, ResponsiveMetrics } from '../types/course.ts';
import { buildSequentialPages } from '../utils/layoutMath.ts';
import type { LogoConfig } from './BrandLogos.tsx';
import { ScheduleRowCard } from './ScheduleRowCard.tsx';

const ROTATION_INTERVAL_MS = 10_000;

interface SchedulePanelProps {
  courses: GroupedCourse[];
  metrics: ResponsiveMetrics;
  logoConfig: LogoConfig;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  isSettingsOpen: boolean;
  isSyncing: boolean;
}

export function SchedulePanel({
  courses,
  metrics,
  logoConfig,
  isDark,
  onToggleTheme,
  onOpenSettings,
  isSettingsOpen,
  isSyncing,
}: SchedulePanelProps) {
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const remainingMsRef = useRef<number>(ROTATION_INTERVAL_MS);

  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 900,
    height: 520,
  });
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [cycleKey, setCycleKey] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);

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

  // Pre-compute strictly sequential, non-overlapping pages that fit containerSize cleanly
  const pages = useMemo(
    () =>
      buildSequentialPages(
        courses,
        containerSize.height,
        containerSize.width,
        metrics,
      ),
    [courses, containerSize.height, containerSize.width, metrics],
  );

  const totalPages = Math.max(1, pages.length);
  const safePageIndex = ((pageIndex % totalPages) + totalPages) % totalPages;
  const visibleRows = pages[safePageIndex] ?? [];

  const totalPagesRef = useRef(totalPages);
  totalPagesRef.current = totalPages;

  const stepPage = (delta: number) => {
    const total = totalPagesRef.current;
    remainingMsRef.current = ROTATION_INTERVAL_MS;
    setPageIndex((prev) => (prev + delta + total) % total);
    setCycleKey((k) => k + 1);
  };

  const handleNext = () => stepPage(1);
  const handlePrev = () => stepPage(-1);
  const togglePause = () => setIsPaused((prev) => !prev);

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
        remainingMsRef.current = ROTATION_INTERVAL_MS;
        setPageIndex((prev) => (prev + 1) % total);
        setCycleKey((k) => k + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const total = totalPagesRef.current;
        remainingMsRef.current = ROTATION_INTERVAL_MS;
        setPageIndex((prev) => (prev - 1 + total) % total);
        setCycleKey((k) => k + 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen]);

  // Clockwork-regular 10-second auto-rotation timer with accurate pause/resume
  const shouldAutoRotate = !isPaused && !isSettingsOpen && totalPages > 1;

  useEffect(() => {
    if (!shouldAutoRotate) {
      return;
    }

    let fired = false;
    const startedAt = Date.now();
    const delay = Math.min(ROTATION_INTERVAL_MS, Math.max(100, remainingMsRef.current));

    const id = window.setTimeout(() => {
      fired = true;
      remainingMsRef.current = ROTATION_INTERVAL_MS;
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
  }, [shouldAutoRotate, cycleKey]);

  return (
    <section
      aria-label="Kommende datoer"
      data-testid="schedule-panel"
      className="flex-1 min-w-0 min-h-0 flex flex-col gap-[clamp(8px,1.1dvh,14px)]"
    >
      {/* Panel header & subtle controls */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 sm:gap-3 min-w-0 flex-wrap">
          <h2 className="text-[clamp(0.96rem,1.4vw,1.38rem)] font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            Kommende datoer
          </h2>
          <span
            data-testid="page-indicator"
            className="text-[clamp(0.72rem,0.95vw,0.92rem)] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap"
          >
            Side {safePageIndex + 1} av {totalPages}
          </span>
        </div>

        {/* Subtle playback, theme, and data/logo controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="flex items-center bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-xl p-0.5 sm:p-1 shadow-xs">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Forrige side"
              className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#F5B400]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePause}
              aria-label={isPaused ? 'Start automatisk sidebytte' : 'Pause automatisk sidebytte'}
              aria-pressed={isPaused}
              className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#F5B400]"
            >
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Neste side"
              className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#F5B400]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Bytt til lyst tema' : 'Bytt til mørkt tema'}
            className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#F5B400]"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Oppdater data og logoer"
            className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#F5B400]"
          >
            <SlidersHorizontal
              className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Measured dynamic schedule list container — ZERO vertical overflow clipping */}
      <div
        ref={listContainerRef}
        data-testid="schedule-list-container"
        data-page-size={visibleRows.length}
        className="flex-1 min-h-0 overflow-hidden flex flex-col"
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
            key={`page-${safePageIndex}-${cycleKey}`}
            className="flex flex-col animate-page-enter"
            style={{ gap: `${metrics.rowGap}px` }}
          >
            {visibleRows.map((course) => (
              <ScheduleRowCard
                key={course.id}
                course={course}
                compactCard={metrics.useCompactRowCard}
                logoConfig={logoConfig}
              />
            ))}
          </div>
        )}
      </div>

      {/* Smooth 10-second bottom progress bar (gradient from #F5B400 to #D91A21) */}
      <div
        className="shrink-0 h-1.5 w-full rounded-full bg-slate-200/90 dark:bg-slate-800 overflow-hidden"
        aria-hidden="true"
      >
        <div
          key={`progress-${cycleKey}`}
          className={`h-full w-full origin-left rounded-full bg-gradient-to-r from-[#F5B400] to-[#D91A21] will-change-transform ${
            totalPages > 1 ? 'animate-progress-fill' : ''
          }`}
          style={{
            animationPlayState: shouldAutoRotate ? 'running' : 'paused',
          }}
        />
      </div>
    </section>
  );
}
