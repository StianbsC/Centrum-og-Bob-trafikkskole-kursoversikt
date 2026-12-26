import { memo, useEffect, useState } from 'react';
import { LogoCard } from './BrandLogos.tsx';

interface HeaderBarProps {
  isPortrait: boolean;
  isVeryShort: boolean;
  customBobLogo: string | null;
  customCentrumLogo: string | null;
  preferSvgLogos: boolean;
  showCentrum: boolean;
  showBob: boolean;
}

const TIME_FORMATTER = new Intl.DateTimeFormat('no-NO', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const DATE_FORMATTER = new Intl.DateTimeFormat('no-NO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('no-NO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

function formatNorwegianDateTime(now: Date): {
  time: string;
  date: string;
  shortDate: string;
} {
  const time = TIME_FORMATTER.format(now);
  const rawDate = DATE_FORMATTER.format(now);
  const rawShort = SHORT_DATE_FORMATTER.format(now);

  const date = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
  const shortDate = rawShort.charAt(0).toUpperCase() + rawShort.slice(1);
  return { time, date, shortDate };
}

export const HeaderBar = memo(function HeaderBar({
  isPortrait,
  isVeryShort,
  customBobLogo,
  customCentrumLogo,
  preferSvgLogos,
  showCentrum,
  showBob,
}: HeaderBarProps) {
  const [clock, setClock] = useState(() => formatNorwegianDateTime(new Date()));

  useEffect(() => {
    let timeoutId: number | undefined;

    const scheduleNextTick = () => {
      const now = new Date();
      const msUntilNextMinute =
        (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
      timeoutId = window.setTimeout(() => {
        const next = formatNorwegianDateTime(new Date());
        setClock((prev) =>
          prev.time === next.time && prev.date === next.date ? prev : next,
        );
        scheduleNextTick();
      }, Math.max(500, msUntilNextMinute));
    };

    scheduleNextTick();
    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  const { time, date, shortDate } = clock;

  return (
    <header
      className={`shrink-0 flex items-center justify-between gap-2 @[640px]:gap-4 bg-white dark:bg-[#111827] border-b border-slate-200/90 dark:border-slate-800/90 shadow-xs ${
        isVeryShort
          ? 'px-[clamp(16px,2cqw,28px)] py-2'
          : isPortrait
            ? 'px-[clamp(12px,3cqw,32px)] py-[clamp(10px,1.5cqh,22px)]'
            : 'px-[clamp(18px,2.2cqw,36px)] py-[clamp(10px,1.4cqh,18px)]'
      }`}
    >
      {/* Left: Visible brand logo(s) inside clean white cards with 2px brand borders */}
      <div className="flex items-center gap-[clamp(6px,1.2cqw,16px)] min-w-0">
        {showCentrum && (
          <LogoCard
            company="Centrum"
            customSrc={customCentrumLogo}
            preferSvg={preferSvgLogos}
            compact={isPortrait || isVeryShort}
          />
        )}
        {showBob && (
          <LogoCard
            company="BOB"
            customSrc={customBobLogo}
            preferSvg={preferSvgLogos}
            compact={isPortrait || isVeryShort}
          />
        )}

        {!isPortrait && (
          <div className="hidden @[640px]:flex flex-col pl-[clamp(8px,1cqw,18px)] ml-[clamp(4px,0.5cqw,8px)] border-l border-slate-200 dark:border-slate-700/80 min-w-0">
            <h1 className="text-[clamp(1.25rem,2cqw,1.95rem)] font-extrabold tracking-tight text-slate-900 dark:text-slate-50 leading-none whitespace-nowrap">
              Kursoversikt
            </h1>
            <p className="text-[clamp(0.75rem,0.9cqw,0.88rem)] font-medium text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
              {showCentrum && showBob
                ? 'Kommende kurs hos Centrum og BOB'
                : showCentrum
                  ? 'Kommende kurs hos Centrum'
                  : 'Kommende kurs hos BOB'}
            </p>
          </div>
        )}
      </div>

      {/* Right: Live Norwegian clock & date */}
      <div className="flex flex-col items-end justify-center shrink-0 text-right">
        <div
          className="text-[clamp(1.2rem,2.4cqw,2.25rem)] font-extrabold tracking-tight leading-none text-slate-900 dark:text-white tabular-nums"
          aria-label={`Klokken er ${time}`}
        >
          {time}
        </div>
        <div className="hidden @[640px]:block text-[clamp(0.75rem,0.95cqw,0.92rem)] font-semibold text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
          {date}
        </div>
        <div className="@[640px]:hidden text-[0.72rem] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 whitespace-nowrap">
          {shortDate}
        </div>
      </div>
    </header>
  );
});
