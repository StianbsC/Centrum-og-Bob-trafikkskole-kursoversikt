import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Company, GroupedCourse } from './types/course.ts';
import { FALLBACK_RAW_COURSES } from './data/fallbackCourses.ts';
import {
  compareCoursesChronologically,
  filterCoursesByCompany,
  filterHeavyVehicleCourses,
  isCourseUpcomingNow,
  parseManualImport,
  processCourses,
  sanitizeGroupedCourses,
  selectSpotlightCourses,
} from './utils/tabsParser.ts';
import { fetchCoursesWithStaticFallback } from './utils/courseFetcher.ts';
import {
  clampRotationSeconds,
  computeResponsiveMetrics,
  getEffectiveViewport,
  getNextRotation,
  parseStoredRotation,
  parseStoredRotationSeconds,
  type ScreenRotation,
} from './utils/layoutMath.ts';
import {
  readLocalStorageItem,
  readSetting,
  writeLocalStorageItem,
  writeSetting,
} from './utils/settingsStorage.ts';
import { HeaderBar } from './components/HeaderBar.tsx';
import { SpotlightPanel } from './components/SpotlightPanel.tsx';
import { SchedulePanel } from './components/SchedulePanel.tsx';
import { EnrollmentFooter } from './components/EnrollmentFooter.tsx';

const DataSettingsModal = lazy(() =>
  import('./components/DataSettingsModal.tsx').then((m) => ({
    default: m.DataSettingsModal,
  })),
);

const THEME_STORAGE_KEY = 'kursoversikt_theme';
const ROTATION_STORAGE_KEY = 'kursoversikt_rotation';
const PAUSED_STORAGE_KEY = 'kursoversikt_paused';
const INTERVAL_STORAGE_KEY = 'kursoversikt_interval_seconds';
const BOB_LOGO_KEY = 'kursoversikt_logo_bob';
const CENTRUM_LOGO_KEY = 'kursoversikt_logo_centrum';
const PREFER_SVG_KEY = 'kursoversikt_prefer_svg';
const MANUAL_COURSES_KEY = 'kursoversikt_manual_courses';
const HIDE_FULL_COURSES_KEY = 'kursoversikt_hide_full_courses';
const SHOW_SPOTLIGHT_KEY = 'kursoversikt_show_spotlight';
const SHOW_CENTRUM_KEY = 'kursoversikt_show_centrum';
const SHOW_BOB_KEY = 'kursoversikt_show_bob';
const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000; // Re-sync live from both websites every 5 minutes

function readStoredLogo(key: string): string | null {
  const raw = readLocalStorageItem(key);
  if (!raw) return null;
  if (raw.startsWith('data:image/')) {
    return raw;
  }
  writeLocalStorageItem(key, null);
  return null;
}

function areCoursesEqual(a: GroupedCourse[], b: GroupedCourse[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const ca = a[i];
    const cb = b[i];
    if (
      ca.id !== cb.id ||
      ca.company !== cb.company ||
      ca.date !== cb.date ||
      ca.time !== cb.time ||
      ca.title !== cb.title ||
      ca.location !== cb.location ||
      ca.price !== cb.price ||
      ca.slots !== cb.slots ||
      ca.statusLabel !== cb.statusLabel ||
      ca.statusTone !== cb.statusTone ||
      ca.isFull !== cb.isFull ||
      ca.classes.length !== cb.classes.length
    ) {
      return false;
    }
    for (let j = 0; j < ca.classes.length; j++) {
      if (ca.classes[j] !== cb.classes[j]) return false;
    }
  }
  return true;
}

export default function App() {
  // Scandinavian Light default, persisted in browser cookies
  const [isDark, setIsDark] = useState<boolean>(() => {
    return readSetting(THEME_STORAGE_KEY) === 'dark';
  });

  // Saved screen mounting orientation (0°, 90°, 180°, 270°), persisted in browser cookies
  const [rotation, setRotation] = useState<ScreenRotation>(() => {
    return parseStoredRotation(readSetting(ROTATION_STORAGE_KEY));
  });

  const [isPaused, setIsPaused] = useState<boolean>(() => {
    return readSetting(PAUSED_STORAGE_KEY) === 'true';
  });
  const [rotationSeconds, setRotationSeconds] = useState<number>(() => {
    return parseStoredRotationSeconds(readSetting(INTERVAL_STORAGE_KEY));
  });
  const [pageMeta, setPageMeta] = useState<{ current: number; total: number }>({
    current: 1,
    total: 1,
  });
  const [navCommand, setNavCommand] = useState<{ delta: number; seq: number } | null>(null);

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1920,
    height: typeof window !== 'undefined' ? window.innerHeight : 1080,
  }));

  const [initialManual] = useState<GroupedCourse[] | null>(() => {
    const raw = readLocalStorageItem(MANUAL_COURSES_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const sanitized = sanitizeGroupedCourses(parsed);
      if (sanitized.length > 0) {
        return sanitized;
      }
    } catch {
      // Malformed JSON
    }
    writeLocalStorageItem(MANUAL_COURSES_KEY, null);
    return null;
  });

  // Immediate built-in fallback dataset (or restored manual import) so screen renders with zero empty flash
  const [courses, setCourses] = useState<GroupedCourse[]>(() =>
    initialManual ?? processCourses(FALLBACK_RAW_COURSES),
  );
  const [dataSource, setDataSource] = useState<'live' | 'fallback' | 'manual'>(() =>
    initialManual ? 'manual' : 'fallback',
  );
  const dataSourceRef = useRef(dataSource);
  dataSourceRef.current = dataSource;
  const fetchSeqRef = useRef<number>(0);
  const [nowMinuteTick, setNowMinuteTick] = useState<number>(() => Math.floor(Date.now() / 60_000));
  const [hideFullCourses, setHideFullCourses] = useState<boolean>(
    () => readSetting(HIDE_FULL_COURSES_KEY) === 'true',
  );
  const [showSpotlight, setShowSpotlight] = useState<boolean>(
    () => readSetting(SHOW_SPOTLIGHT_KEY) !== 'false',
  );
  const [visibleSchools, setVisibleSchools] = useState<{ centrum: boolean; bob: boolean }>(() => {
    const centrum = readSetting(SHOW_CENTRUM_KEY) !== 'false';
    const bob = readSetting(SHOW_BOB_KEY) !== 'false';
    return !centrum && !bob ? { centrum: true, bob: true } : { centrum, bob };
  });
  const showCentrum = visibleSchools.centrum;
  const showBob = visibleSchools.bob;
  const [fetchedAt, setFetchedAt] = useState<string>(() => new Date().toISOString());
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  const [customBobLogo, setCustomBobLogo] = useState<string | null>(() =>
    readStoredLogo(BOB_LOGO_KEY),
  );
  const [customCentrumLogo, setCustomCentrumLogo] = useState<string | null>(() =>
    readStoredLogo(CENTRUM_LOGO_KEY),
  );
  const [preferSvgLogos, setPreferSvgLogos] = useState<boolean>(
    () => readSetting(PREFER_SVG_KEY) === 'true',
  );

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    writeSetting(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
  }, [isDark]);

  // Track monitor / window dimensions with rAF coalescing for smooth, low-CPU resizing
  useEffect(() => {
    let rafId = 0;
    const onResize = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const w = window.innerWidth;
        const h = window.innerHeight;
        setViewport((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h },
        );
      });
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Keep reception tablets and kiosk monitors awake while displaying the signage screen
  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return;

    let activeSentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        activeSentinel = await nav.wakeLock!.request('screen');
      } catch {
        // Ignore when browser/iframe policy disallows Screen Wake Lock
      }
    };

    void acquire();
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void activeSentinel?.release().catch(() => {});
    };
  }, []);

  // Fetch latest courses from live Express /api/courses (Render / AI Studio / custom VITE_API_BASE_URL)
  // or fall back seamlessly to static ./courses.json (GitHub Pages scheduled sync)
  const fetchLiveCourses = useCallback(async (forceRefresh = false) => {
    const seq = ++fetchSeqRef.current;
    setIsSyncing(true);
    try {
      const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '';
      const isGitHubPages =
        typeof window !== 'undefined' &&
        window.location.hostname.endsWith('.github.io');
      const data = await fetchCoursesWithStaticFallback({
        forceRefresh,
        apiBaseUrl,
        baseUrl: import.meta.env.BASE_URL || './',
        preferStatic: isGitHubPages && !apiBaseUrl,
      });

      // Drop stale responses or background polls overtaken by a manual operator import
      if (seq !== fetchSeqRef.current) return;
      if (!forceRefresh && dataSourceRef.current === 'manual') return;

      if (data && data.courses.length > 0) {
        const incoming = data.courses;
        setCourses((prev) => (areCoursesEqual(prev, incoming) ? prev : incoming));
        setDataSource(data.source === 'live' ? 'live' : 'fallback');
        writeLocalStorageItem(MANUAL_COURSES_KEY, null);
        setFetchedAt(data.fetchedAt);
        setWarnings(data.warnings);
      } else {
        setWarnings((prev) =>
          prev.length > 0
            ? prev
            : ['Viser lagret 2027-oversikt (live-tilkobling utilgjengelig).'],
        );
      }
    } catch {
      if (seq !== fetchSeqRef.current) return;
      // Keep current/fallback dataset cleanly without disrupting the TV display
      setWarnings((prev) =>
        prev.length > 0
          ? prev
          : ['Viser lagret 2027-oversikt (live-tilkobling utilgjengelig).'],
      );
    } finally {
      if (seq === fetchSeqRef.current) {
        setIsSyncing(false);
      }
    }
  }, []);

  // Keep current minute fresh across course cutoffs and midnight for 24/7 reception TV screens
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = Math.floor(Date.now() / 60_000);
      setNowMinuteTick((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Initial live sync + automatic 5-minute polling + sync on visibility/online restore
  // Respects operator manual imports until they explicitly click "Oppdater nå"
  useEffect(() => {
    if (dataSourceRef.current !== 'manual') {
      void fetchLiveCourses(false);
    }

    const intervalId = window.setInterval(() => {
      if (dataSourceRef.current !== 'manual') {
        void fetchLiveCourses(true);
      }
    }, AUTO_SYNC_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNowMinuteTick(Math.floor(Date.now() / 60_000));
        if (dataSourceRef.current !== 'manual') {
          void fetchLiveCourses(true);
        }
      }
    };
    const handleOnline = () => {
      if (dataSourceRef.current !== 'manual') {
        void fetchLiveCourses(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, [fetchLiveCourses]);

  const upcomingCourses = useMemo(() => {
    const now = new Date(nowMinuteTick * 60_000);
    const active = courses.filter((c) => isCourseUpcomingNow(c, now));
    const filtered = filterHeavyVehicleCourses(active);
    const byCompany = filterCoursesByCompany(filtered, showCentrum, showBob);
    const visible = hideFullCourses ? byCompany.filter((c) => !c.isFull) : byCompany;
    return [...visible].sort(compareCoursesChronologically);
  }, [courses, nowMinuteTick, hideFullCourses, showCentrum, showBob]);

  const effectiveViewport = useMemo(
    () => getEffectiveViewport(viewport.width, viewport.height, rotation),
    [viewport.width, viewport.height, rotation],
  );

  const metrics = useMemo(
    () => computeResponsiveMetrics(effectiveViewport.width, effectiveViewport.height),
    [effectiveViewport.width, effectiveViewport.height],
  );

  const handleRotateScreen = useCallback(() => {
    setRotation((prev) => {
      const next = getNextRotation(prev);
      writeSetting(ROTATION_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      writeSetting(PAUSED_STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const handleChangeRotationSeconds = useCallback((seconds: number) => {
    const clamped = clampRotationSeconds(seconds);
    setRotationSeconds(clamped);
    writeSetting(INTERVAL_STORAGE_KEY, String(clamped));
  }, []);

  const handleToggleHideFullCourses = useCallback(() => {
    setHideFullCourses((prev) => {
      const next = !prev;
      writeSetting(HIDE_FULL_COURSES_KEY, String(next));
      return next;
    });
  }, []);

  const handleToggleShowSpotlight = useCallback(() => {
    setShowSpotlight((prev) => {
      const next = !prev;
      writeSetting(SHOW_SPOTLIGHT_KEY, String(next));
      return next;
    });
  }, []);

  const handleToggleCompany = useCallback((company: Company) => {
    setVisibleSchools((prev) => {
      const next =
        company === 'Centrum'
          ? { ...prev, centrum: !prev.centrum }
          : { ...prev, bob: !prev.bob };
      // Prevent turning off both schools so the signage screen never goes completely empty
      if (!next.centrum && !next.bob) {
        return prev;
      }
      writeSetting(SHOW_CENTRUM_KEY, String(next.centrum));
      writeSetting(SHOW_BOB_KEY, String(next.bob));
      return next;
    });
  }, []);

  const handlePrevPage = useCallback(() => {
    setNavCommand((prev) => ({ delta: -1, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleNextPage = useCallback(() => {
    setNavCommand((prev) => ({ delta: 1, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handlePageMetaChange = useCallback((current: number, total: number) => {
    setPageMeta((prev) =>
      prev.current === current && prev.total === total ? prev : { current, total },
    );
  }, []);

  const spotlightCourses = useMemo(
    () => selectSpotlightCourses(upcomingCourses, Math.max(3, metrics.spotlightCount)),
    [upcomingCourses, metrics.spotlightCount],
  );

  const bobCount = useMemo(
    () => upcomingCourses.filter((c) => c.company === 'BOB').length,
    [upcomingCourses],
  );
  const centrumCount = useMemo(
    () => upcomingCourses.filter((c) => c.company === 'Centrum').length,
    [upcomingCourses],
  );

  const handleImportManual = useCallback(
    (content: string, company: Company) => {
      try {
        const raw = parseManualImport(content, company);
        if (raw.length === 0) {
          return {
            ok: false,
            message: 'Fant ingen gyldige kurs i teksten eller filen.',
          };
        }
        const processed = processCourses(raw);
        if (processed.length === 0) {
          return {
            ok: false,
            message: 'Alle importerte kurs ligger tilbake i tid.',
          };
        }
        setCourses(processed);
        setDataSource('manual');
        writeLocalStorageItem(MANUAL_COURSES_KEY, JSON.stringify(processed));
        setFetchedAt(new Date().toISOString());
        setWarnings([]);
        return {
          ok: true,
          message: `Importerte ${processed.length} kommende kurs.`,
        };
      } catch {
        return {
          ok: false,
          message: 'Kunne ikke lese formatet. Kontroller JSON eller HTML.',
        };
      }
    },
    [],
  );

  const handleResetFallback = useCallback(() => {
    setCourses(processCourses(FALLBACK_RAW_COURSES));
    setDataSource('fallback');
    writeLocalStorageItem(MANUAL_COURSES_KEY, null);
    setFetchedAt(new Date().toISOString());
    setWarnings([]);
  }, []);

  const handleUploadLogo = useCallback((company: Company, dataUrl: string): boolean => {
    if (!dataUrl.startsWith('data:image/')) {
      return false;
    }
    let persisted = false;
    if (company === 'BOB') {
      setCustomBobLogo(dataUrl);
      persisted = writeLocalStorageItem(BOB_LOGO_KEY, dataUrl);
    } else {
      setCustomCentrumLogo(dataUrl);
      persisted = writeLocalStorageItem(CENTRUM_LOGO_KEY, dataUrl);
    }
    setPreferSvgLogos(false);
    writeSetting(PREFER_SVG_KEY, 'false');
    return persisted;
  }, []);

  const handleResetLogos = useCallback(() => {
    setCustomBobLogo(null);
    setCustomCentrumLogo(null);
    writeLocalStorageItem(BOB_LOGO_KEY, null);
    writeLocalStorageItem(CENTRUM_LOGO_KEY, null);
  }, []);

  const handleTogglePreferSvg = useCallback((prefer: boolean) => {
    setPreferSvgLogos(prefer);
    writeSetting(PREFER_SVG_KEY, String(prefer));
  }, []);

  const isVeryShort = metrics.hideSpotlight;
  const logoConfig = useMemo(
    () => ({
      customBobLogo,
      customCentrumLogo,
      preferSvgLogos,
    }),
    [customBobLogo, customCentrumLogo, preferSvgLogos],
  );

  const stageStyle =
    rotation === 0
      ? undefined
      : {
          width: `${effectiveViewport.width}px`,
          height: `${effectiveViewport.height}px`,
          top: '50%',
          left: '50%',
          transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
        };

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#f1f5f9] dark:bg-[#090d16]">
      <div
        data-testid="app-stage"
        data-layout-mode={metrics.mode}
        data-rotation={rotation}
        style={stageStyle}
        className={`signage-stage ${
          rotation === 0 ? 'h-[100dvh] w-screen' : 'fixed'
        } overflow-hidden flex flex-col bg-[#f1f5f9] text-[#0f172a] dark:bg-[#090d16] dark:text-[#f8fafc] transition-colors duration-200`}
      >
        {/* Top Header */}
        <HeaderBar
          isPortrait={metrics.isPortrait}
          isVeryShort={isVeryShort}
          customBobLogo={customBobLogo}
          customCentrumLogo={customCentrumLogo}
          preferSvgLogos={preferSvgLogos}
          showCentrum={showCentrum}
          showBob={showBob}
        />

        {/* Portrait sub-header title */}
        {metrics.isPortrait && !isVeryShort && (
          <div className="shrink-0 px-[clamp(16px,3.2cqw,32px)] pt-[clamp(10px,1.2cqh,18px)] flex items-baseline justify-between gap-3">
            <h1 className="text-[clamp(1.35rem,3.4cqw,2rem)] font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
              Kursoversikt
            </h1>
            <span className="text-[clamp(0.75rem,1.5cqw,0.92rem)] font-semibold text-slate-500 dark:text-slate-400">
              {showCentrum && showBob ? 'Centrum og BOB' : showCentrum ? 'Centrum' : 'BOB'}
            </span>
          </div>
        )}

        {/* Main Two-Panel Digital Signage Workspace */}
        <main
          className={`flex-1 min-h-0 flex ${
            metrics.isPortrait ? 'flex-col' : 'flex-row'
          } gap-[clamp(14px,1.8cqw,26px)] ${
            isVeryShort
              ? 'px-[clamp(16px,2cqw,28px)] py-2.5'
              : metrics.isPortrait
                ? 'px-[clamp(16px,3.2cqw,32px)] py-[clamp(12px,1.4cqh,20px)]'
                : 'px-[clamp(18px,2.2cqw,36px)] py-[clamp(14px,1.8cqh,24px)]'
          }`}
        >
          {showSpotlight && !metrics.hideSpotlight && (
            <SpotlightPanel
              courses={spotlightCourses}
              isPortrait={metrics.isPortrait}
              spotlightCount={metrics.spotlightCount}
              logoConfig={logoConfig}
            />
          )}

          <SchedulePanel
            courses={upcomingCourses}
            metrics={metrics}
            logoConfig={logoConfig}
            rotationIntervalMs={rotationSeconds * 1000}
            isPaused={isPaused}
            onTogglePause={handleTogglePause}
            onRotateScreen={handleRotateScreen}
            navCommand={navCommand}
            onPageMetaChange={handlePageMetaChange}
            onOpenSettings={() => setIsSettingsOpen(true)}
            isSettingsOpen={isSettingsOpen}
            isSyncing={isSyncing}
          />
        </main>

        {/* Clear Sign-Up Footer with Scannable QR Codes, Brand Logos, Direct URLs & Phone Numbers */}
        <EnrollmentFooter
          isPortrait={metrics.isPortrait}
          isVeryShort={isVeryShort}
          logoConfig={logoConfig}
          showCentrum={showCentrum}
          showBob={showBob}
        />

        {/* Operator Settings Modal (code-split so the public ad screen never loads it until opened) */}
        {isSettingsOpen && (
          <Suspense fallback={null}>
            <DataSettingsModal
              open={isSettingsOpen}
              onClose={() => setIsSettingsOpen(false)}
              source={dataSource}
              fetchedAt={fetchedAt}
              courseCount={upcomingCourses.length}
              bobCount={bobCount}
              centrumCount={centrumCount}
              warnings={warnings}
              isSyncing={isSyncing}
              onRefreshLive={() => fetchLiveCourses(true)}
              onImportManual={handleImportManual}
              onResetFallback={handleResetFallback}
              preferSvgLogos={preferSvgLogos}
              onTogglePreferSvg={handleTogglePreferSvg}
              onUploadLogo={handleUploadLogo}
              onResetLogos={handleResetLogos}
              hasCustomLogos={Boolean(customBobLogo || customCentrumLogo)}
              rotation={rotation}
              onRotateScreen={handleRotateScreen}
              isDark={isDark}
              onToggleTheme={() => setIsDark((prev) => !prev)}
              isPaused={isPaused}
              onTogglePause={handleTogglePause}
              onPrevPage={handlePrevPage}
              onNextPage={handleNextPage}
              currentPage={pageMeta.current}
              totalPages={pageMeta.total}
              rotationIntervalSeconds={rotationSeconds}
              onChangeRotationIntervalSeconds={handleChangeRotationSeconds}
              hideFullCourses={hideFullCourses}
              onToggleHideFullCourses={handleToggleHideFullCourses}
              showSpotlight={showSpotlight}
              onToggleShowSpotlight={handleToggleShowSpotlight}
              showCentrum={showCentrum}
              showBob={showBob}
              onToggleCompany={handleToggleCompany}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
