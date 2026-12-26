import { memo } from 'react';
import { MapPin } from 'lucide-react';
import type { GroupedCourse } from '../types/course.ts';
import { formatCourseDateParts } from '../utils/tabsParser.ts';
import { MiniLogoBadge, type LogoConfig } from './BrandLogos.tsx';
import { ClassPill, StatusPill } from './Pills.tsx';

interface ScheduleRowCardProps {
  course: GroupedCourse;
  compactCard: boolean;
  logoConfig: LogoConfig;
}

export const ScheduleRowCard = memo(function ScheduleRowCard({
  course,
  compactCard,
  logoConfig,
}: ScheduleRowCardProps) {
  const d = formatCourseDateParts(course.date);
  const isBob = course.company === 'BOB';
  const stripeColor = isBob
    ? course.isFull
      ? 'bg-[#F5B400]/45'
      : 'bg-[#F5B400]'
    : course.isFull
      ? 'bg-[#D91A21]/45'
      : 'bg-[#D91A21]';
  const logoCellTint = isBob
    ? 'bg-[#F5B400]/[0.06] dark:bg-[#F5B400]/[0.08]'
    : 'bg-[#D91A21]/[0.05] dark:bg-[#D91A21]/[0.09]';
  const cardSurface = course.isFull
    ? 'bg-white/75 dark:bg-[#111827]/70 border-slate-200/75 dark:border-slate-800/75'
    : !isBob
      ? 'bg-gradient-to-r from-[#D91A21]/[0.03] via-white to-white dark:from-[#D91A21]/[0.07] dark:via-[#111827] dark:to-[#111827] border-slate-200/90 dark:border-slate-800'
      : 'bg-white dark:bg-[#111827] border-slate-200/90 dark:border-slate-800';
  const titleTone = course.isFull
    ? 'text-slate-600 dark:text-slate-400'
    : 'text-slate-900 dark:text-white';
  const priceTone = course.isFull
    ? 'text-slate-500 dark:text-slate-400'
    : 'text-slate-900 dark:text-slate-100';

  if (compactCard) {
    // Portrait & Compact Landscape: spacious layout with dedicated aligned logo slot on >= sm screens
    // and inline prominent logo on narrow mobile (< sm) so course titles NEVER truncate with "..."
    return (
      <article
        data-testid="schedule-row"
        data-full={course.isFull ? 'true' : 'false'}
        className={`flex items-stretch rounded-xl border shadow-xs overflow-hidden [contain:layout_style] ${cardSurface}`}
      >
        {/* Col 1: 8px company color stripe */}
        <div className={`w-2 shrink-0 ${stripeColor}`} aria-hidden="true" />

        {/* Col 2: Date & Time (generous fixed width so dates never crush) */}
        <div className="shrink-0 w-[clamp(86px,15cqw,140px)] flex flex-col justify-center px-[clamp(8px,1.4cqw,15px)] py-2 @[640px]:py-2.5 border-r border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-baseline gap-1 whitespace-nowrap">
            <span className="text-[clamp(0.7rem,1.35cqw,0.88rem)] font-bold text-slate-500 dark:text-slate-400">
              {d.weekday}
            </span>
            <span className="text-[clamp(0.86rem,1.75cqw,1.14rem)] font-extrabold text-slate-900 dark:text-white tabular-nums">
              {d.shortDate}
            </span>
          </div>
          <span className="text-[clamp(0.68rem,1.3cqw,0.88rem)] font-semibold text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums whitespace-nowrap">
            {course.time}
          </span>
        </div>

        {/* Dedicated Administrator Logo column on Portrait TV / Compact Landscape (>= 640px) */}
        <div
          className={`hidden @[640px]:flex shrink-0 items-center justify-center px-[clamp(8px,1.3cqw,14px)] py-2 border-r border-slate-100 dark:border-slate-800/80 ${logoCellTint}`}
        >
          <MiniLogoBadge
            company={course.company}
            logoConfig={logoConfig}
            variant="compact"
          />
        </div>

        {/* Col 3: Full wrapping Course Title + Class pill + Location (plus logo inline on < 640px mobile) */}
        <div className="flex-1 min-w-0 flex flex-col justify-center px-[clamp(9px,1.6cqw,18px)] py-2 @[640px]:py-2.5 gap-1 @[640px]:gap-1.5">
          <h3 className={`text-[clamp(0.86rem,1.8cqw,1.16rem)] font-bold leading-snug break-words ${titleTone}`}>
            {course.title}
          </h3>
          <div className="flex items-center gap-1.5 @[640px]:gap-2 flex-wrap">
            <span className="@[640px]:hidden inline-flex">
              <MiniLogoBadge
                company={course.company}
                logoConfig={logoConfig}
                variant="compact"
              />
            </span>
            <ClassPill classes={course.classes} size="sm" />
            {course.location && (
              <span className="inline-flex items-center gap-1 text-[clamp(0.7rem,1.28cqw,0.84rem)] font-medium text-slate-500 dark:text-slate-400">
                <MapPin className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
                <span>{course.location}</span>
              </span>
            )}
          </div>
        </div>

        {/* Col 4: Price + Status pill stacked cleanly on the right */}
        <div className="shrink-0 flex flex-col items-end justify-center gap-1.5 px-[clamp(8px,1.5cqw,18px)] py-2 @[640px]:py-2.5 text-right">
          <span className={`text-[clamp(0.82rem,1.6cqw,1.12rem)] font-extrabold tabular-nums whitespace-nowrap ${priceTone}`}>
            {course.price}
          </span>
          <StatusPill
            label={course.statusLabel}
            tone={course.statusTone}
            size="sm"
          />
        </div>
      </article>
    );
  }

  // Wide Landscape: dedicated aligned Administrator Logo column for instant TV readability
  // (8px stripe | Date & Time | Administrator Logo | Course title + location | Class pill | Price | Status pill)
  return (
    <article
      data-testid="schedule-row"
      data-full={course.isFull ? 'true' : 'false'}
      className={`grid grid-cols-[8px_minmax(142px,11cqw)_auto_minmax(0,1fr)_auto_minmax(96px,7cqw)_minmax(116px,8.5cqw)] items-stretch rounded-xl border shadow-xs overflow-hidden [contain:layout_style] ${cardSurface}`}
    >
      {/* Col 1: 8px company color stripe */}
      <div className={stripeColor} aria-hidden="true" />

      {/* Col 2: Date & Time */}
      <div className="flex flex-col justify-center px-4 py-2.5 border-r border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40">
        <div className="flex items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-[clamp(0.76rem,0.88cqw,0.88rem)] font-bold text-slate-500 dark:text-slate-400">
            {d.weekday}
          </span>
          <span className={`text-[clamp(0.98rem,1.15cqw,1.16rem)] font-extrabold tabular-nums ${titleTone}`}>
            {d.shortDate}
          </span>
        </div>
        <span className="text-[clamp(0.76rem,0.88cqw,0.88rem)] font-semibold text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums whitespace-nowrap">
          {course.time}
        </span>
      </div>

      {/* Col 3: Dedicated aligned Administrator Logo */}
      <div
        className={`flex items-center justify-center px-3.5 py-2 border-r border-slate-100 dark:border-slate-800/80 ${logoCellTint} ${
          course.isFull ? 'opacity-80' : ''
        }`}
      >
        <MiniLogoBadge
          company={course.company}
          logoConfig={logoConfig}
          variant="row"
        />
      </div>

      {/* Col 4: Course title + location */}
      <div className="min-w-0 flex flex-col justify-center px-4 py-2 gap-1">
        <h3 className={`text-[clamp(0.95rem,1.15cqw,1.16rem)] font-bold leading-snug truncate ${titleTone}`}>
          {course.title}
        </h3>
        {course.location && (
          <p className="flex items-center gap-1.5 text-[clamp(0.74rem,0.84cqw,0.84rem)] font-medium text-slate-500 dark:text-slate-400 truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
            <span className="truncate">{course.location}</span>
          </p>
        )}
      </div>

      {/* Col 5: Class pill */}
      <div className="flex items-center justify-end px-3">
        <ClassPill classes={course.classes} />
      </div>

      {/* Col 6: Price */}
      <div className="flex items-center justify-end px-3">
        <span className={`text-[clamp(0.92rem,1.08cqw,1.1rem)] font-extrabold tabular-nums whitespace-nowrap ${priceTone}`}>
          {course.price}
        </span>
      </div>

      {/* Col 7: Status pill */}
      <div className="flex items-center justify-end pr-4 pl-2">
        <StatusPill label={course.statusLabel} tone={course.statusTone} />
      </div>
    </article>
  );
});

