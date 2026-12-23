import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Company, GroupedCourse } from './types/course.ts';
import { FALLBACK_RAW_COURSES } from './data/fallbackCourses.ts';
import {
  getLocalIsoDate,
  parseManualImport,
  processCourses,
  selectSpotlightCourses,
} from './utils/tabsParser.ts';
import { fetchCoursesWithStaticFallback } from './utils/courseFetcher.ts';
import { computeResponsiveMetrics } from './utils/layoutMath.ts';
import { HeaderBar } from './components/HeaderBar.tsx';
import { SpotlightPanel } from './components/SpotlightPanel.tsx';
import { SchedulePanel } from './components/SchedulePanel.tsx';
import { DataSettingsModal } from './components/DataSettingsModal.tsx';

const THEME_STORAGE_KEY = 'kursoversikt_theme';
const BOB_LOGO_KEY = 'kursoversikt_logo_bob';
const CENTRUM_LOGO_KEY = 'kursoversikt_logo_centrum';
const PREFER_SVG_KEY = 'kursoversikt_prefer_svg';
const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000; // Re-sync live from both websites every 5 minutes

function readLocalStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalStorage(key: string, value: string | null) {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export default function App() {
  // Scandinavian Light default, persisted in localStorage
  const [isDark, setIsDark] = useState<boolean>(() => {
    return readLocalStorage(THEME_STORAGE_KEY) === 'dark';
  });

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1920,
    height: typeof window !== 'undefined' ? window.innerHeight : 1080,
  }));

  // Immediate built-in fallback dataset so screen renders with zero empty flash
  const [courses, setCourses] = useState<GroupedCourse[]>(() =>
    processCourses(FALLBACK_RAW_COURSES),
  );
  const [dataSource, setDataSource] = useState<'live' | 'fallback' | 'manual'>('fallback');
  const dataSourceRef = useRef(dataSource);
  dataSourceRef.current = dataSource;
  const [todayIso, setTodayIso] = useState<string>(() => getLocalIsoDate());
  const [fetchedAt, setFetchedAt] = useState<string>(() => new Date().toISOString());
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  const [customBobLogo, setCustomBobLogo] = useState<string | null>(() =>
    readLocalStorage(BOB_LOGO_KEY),
  );
  const [customCentrumLogo, setCustomCentrumLogo] = useState<string | null>(() =>
    readLocalStorage(CENTRUM_LOGO_KEY),
  );
  const [preferSvgLogos, setPreferSvgLogos] = useState<boolean>(
    () => readLocalStorage(PREFER_SVG_KEY) === 'true',
  );

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    writeLocalStorage(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
  }, [isDark]);

  // Track monitor / window dimensions for 16:9, 9:16, compact, and short screens
  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Fetch latest courses from live Express /api/courses (Render / AI Studio / custom VITE_API_BASE_URL)
  // or fall back seamlessly to static ./courses.json (GitHub Pages scheduled sync)
  const fetchLiveCourses = useCallback(async (forceRefresh = false) => {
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

      if (data && data.courses.length > 0) {
        const incoming = data.courses;
        setCourses((prev) =>
          JSON.stringify(prev) === JSON.stringify(incoming) ? prev : incoming,
        );
        setDataSource(data.source === 'live' ? 'live' : 'fallback');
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
      // Keep current/fallback dataset cleanly without disrupting the TV display
      setWarnings((prev) =>
        prev.length > 0
          ? prev
          : ['Viser lagret 2027-oversikt (live-tilkobling utilgjengelig).'],
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Keep todayIso fresh across midnight for 24/7 reception TV screens
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getLocalIsoDate();
      setTodayIso((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Initial live sync + automatic 5-minute polling + sync on visibility/online restore
  // Respects operator manual imports until they explicitly click "Oppdater nå"
  useEffect(() => {
    void fetchLiveCourses(false);

    const intervalId = window.setInterval(() => {
      if (dataSourceRef.current !== 'manual') {
        void fetchLiveCourses(true);
      }
    }, AUTO_SYNC_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setTodayIso(getLocalIsoDate());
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

  const upcomingCourses = useMemo(
    () => courses.filter((c) => c.date >= todayIso),
    [courses, todayIso],
  );

  const metrics = useMemo(
    () => computeResponsiveMetrics(viewport.width, viewport.height),
    [viewport.width, viewport.height],
  );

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
    setFetchedAt(new Date().toISOString());
    setWarnings([]);
  }, []);

  const handleUploadLogo = useCallback((company: Company, dataUrl: string) => {
    if (company === 'BOB') {
      setCustomBobLogo(dataUrl);
      writeLocalStorage(BOB_LOGO_KEY, dataUrl);
    } else {
      setCustomCentrumLogo(dataUrl);
      writeLocalStorage(CENTRUM_LOGO_KEY, dataUrl);
    }
    setPreferSvgLogos(false);
    writeLocalStorage(PREFER_SVG_KEY, 'false');
  }, []);

  const handleResetLogos = useCallback(() => {
    setCustomBobLogo(null);
    setCustomCentrumLogo(null);
    writeLocalStorage(BOB_LOGO_KEY, null);
    writeLocalStorage(CENTRUM_LOGO_KEY, null);
  }, []);

  const handleTogglePreferSvg = useCallback((prefer: boolean) => {
    setPreferSvgLogos(prefer);
    writeLocalStorage(PREFER_SVG_KEY, String(prefer));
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

  return (
    <div
      data-layout-mode={metrics.mode}
      className="h-[100dvh] w-screen overflow-hidden flex flex-col bg-[#f1f5f9] text-[#0f172a] dark:bg-[#090d16] dark:text-[#f8fafc] transition-colors duration-200"
    >
      {/* Top Header */}
      <HeaderBar
        isPortrait={metrics.isPortrait}
        isVeryShort={isVeryShort}
        customBobLogo={customBobLogo}
        customCentrumLogo={customCentrumLogo}
        preferSvgLogos={preferSvgLogos}
      />

      {/* Portrait sub-header title */}
      {metrics.isPortrait && !isVeryShort && (
        <div className="shrink-0 px-[clamp(16px,3.2vw,32px)] pt-[clamp(10px,1.2dvh,18px)] flex items-baseline justify-between gap-3">
          <h1 className="text-[clamp(1.35rem,3.4vw,2rem)] font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
            Kursoversikt
          </h1>
          <span className="text-[clamp(0.75rem,1.5vw,0.92rem)] font-semibold text-slate-500 dark:text-slate-400">
            BOB og Centrum
          </span>
        </div>
      )}

      {/* Main Two-Panel Digital Signage Workspace */}
      <main
        className={`flex-1 min-h-0 flex ${
          metrics.isPortrait ? 'flex-col' : 'flex-row'
        } gap-[clamp(14px,1.8vw,26px)] ${
          isVeryShort
            ? 'px-[clamp(16px,2vw,28px)] py-2.5'
            : metrics.isPortrait
              ? 'px-[clamp(16px,3.2vw,32px)] py-[clamp(12px,1.4dvh,20px)]'
              : 'px-[clamp(18px,2.2vw,36px)] py-[clamp(14px,1.8dvh,24px)]'
        }`}
      >
        {!metrics.hideSpotlight && (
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
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          isSettingsOpen={isSettingsOpen}
          isSyncing={isSyncing}
        />
      </main>

      {/* Minimal Footer */}
      <footer
        className={`shrink-0 flex items-center justify-center bg-white/80 dark:bg-[#111827]/85 border-t border-slate-200/80 dark:border-slate-800/80 text-center ${
          isVeryShort ? 'py-1.5 px-4' : 'py-[clamp(8px,1dvh,13px)] px-4'
        }`}
      >
        <p className="text-[clamp(0.78rem,0.98vw,0.96rem)] font-semibold text-slate-600 dark:text-slate-300 tracking-tight">
          Påmelding:{' '}
          <span className="font-bold text-slate-900 dark:text-white">
            bobtrafikkskoletonsberg.no
          </span>{' '}
          <span aria-hidden="true" className="mx-1.5 text-slate-400">
            •
          </span>{' '}
          <span className="font-bold text-slate-900 dark:text-white">
            tut-tut.no
          </span>
        </p>
      </footer>

      {/* Operator Data & Logo Settings Modal */}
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
      />
    </div>
  );
}
