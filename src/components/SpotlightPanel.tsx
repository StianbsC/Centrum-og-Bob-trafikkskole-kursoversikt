import { memo } from 'react';
import { MapPin, Clock } from 'lucide-react';
import type { GroupedCourse } from '../types/course.ts';
import { formatCourseDateParts } from '../utils/tabsParser.ts';
import { MiniLogoBadge, type LogoConfig } from './BrandLogos.tsx';
import { ClassPill, StatusPill } from './Pills.tsx';

interface SpotlightPanelProps {
  courses: GroupedCourse[];
  isPortrait: boolean;
  spotlightCount: number;
  logoConfig: LogoConfig;
}

export const SpotlightPanel = memo(function SpotlightPanel({
  courses,
  isPortrait,
  spotlightCount,
  logoConfig,
}: SpotlightPanelProps) {
  const visibleCourses = courses.slice(0, spotlightCount);

  if (visibleCourses.length === 0) {
    return null;
  }

  if (isPortrait) {
    const gridCols = spotlightCount <= 2 ? 'grid-cols-2' : 'grid-cols-3';

    return (
      <section
        aria-label="Neste ledige kurs"
        data-testid="spotlight-panel"
        className="shrink-0 flex flex-col gap-[clamp(8px,1cqh,14px)]"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="inline-flex items-center gap-2 text-[clamp(1rem,2.4cqw,1.35rem)] font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.55)] shrink-0" aria-hidden="true" />
            Neste ledige kurs
          </h2>
          <span className="text-[clamp(0.72rem,1.4cqw,0.85rem)] font-semibold text-slate-500 dark:text-slate-400">
            Ledige plasser først
          </span>
        </div>

        <div className={`grid ${gridCols} gap-[clamp(10px,1.5cqw,16px)]`}>
          {visibleCourses.map((course) => {
            const d = formatCourseDateParts(course.date);
            const stripeColor =
              course.company === 'BOB' ? 'bg-[#F5B400]' : 'bg-[#D91A21]';

            return (
              <article
                key={course.id}
                className="relative flex flex-col justify-between bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden"
              >
                <div className={`h-2 w-full ${stripeColor}`} aria-hidden="true" />
                <div className="flex-1 flex flex-col justify-between p-2.5 @[640px]:p-[clamp(11px,1.6cqw,18px)] gap-2 @[640px]:gap-2.5">
                  {/* Top row: Date badge + Prominent administrator logo */}
                  <div className="flex items-center justify-between gap-1.5 @[640px]:gap-2">
                    <span className="inline-flex items-center gap-1 text-[clamp(0.7rem,1.45cqw,0.9rem)] font-bold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800/90 px-2 @[640px]:px-2.5 py-1 rounded-lg tabular-nums whitespace-nowrap">
                      <span>{d.weekday}</span>
                      <span>{d.shortDate}</span>
                    </span>
                    <MiniLogoBadge
                      company={course.company}
                      logoConfig={logoConfig}
                      variant="spotlight"
                    />
                  </div>

                  {/* Full-width course title */}
                  <h3 className="text-[clamp(0.92rem,1.85cqw,1.18rem)] font-bold text-slate-900 dark:text-white leading-snug">
                    {course.title}
                  </h3>

                  {/* Time, class, price & status */}
                  <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[clamp(0.72rem,1.3cqw,0.84rem)] font-semibold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        <Clock className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
                        {course.time}
                      </span>
                      <ClassPill classes={course.classes} size="sm" />
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[clamp(0.84rem,1.5cqw,1rem)] font-extrabold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                        {course.price}
                      </span>
                      <StatusPill
                        label={course.statusLabel}
                        tone={course.statusTone}
                        size="sm"
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  // Landscape Left Sidebar Column (~26cqw, max 390px) with 3 stacked cards
  return (
    <aside
      aria-label="Neste ledige kurs"
      data-testid="spotlight-panel"
      className="shrink-0 w-[clamp(270px,26cqw,390px)] min-h-0 flex flex-col gap-[clamp(10px,1.2cqh,16px)]"
    >
      <div className="shrink-0 flex items-baseline justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-[clamp(1.05rem,1.35cqw,1.35rem)] font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.55)] shrink-0" aria-hidden="true" />
          Neste ledige kurs
        </h2>
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-[clamp(10px,1.2cqh,14px)]">
        {visibleCourses.map((course) => {
          const d = formatCourseDateParts(course.date);
          const stripeColor =
            course.company === 'BOB' ? 'bg-[#F5B400]' : 'bg-[#D91A21]';

          return (
            <article
              key={course.id}
              className="flex-1 min-h-0 flex bg-white dark:bg-[#111827] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden"
            >
              <div className={`w-2 shrink-0 ${stripeColor}`} aria-hidden="true" />
              <div className="flex-1 min-w-0 flex flex-col justify-between p-[clamp(12px,1.25cqw,18px)] gap-2">
                {/* Top row: Date pill + Prominent administrator logo */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[clamp(0.82rem,0.98cqw,0.96rem)] font-extrabold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg tabular-nums whitespace-nowrap">
                      {d.weekday} {d.shortDate}
                    </span>
                    <span className="text-[clamp(0.75rem,0.88cqw,0.86rem)] font-semibold text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {course.time}
                    </span>
                  </div>
                  <MiniLogoBadge
                    company={course.company}
                    logoConfig={logoConfig}
                    variant="spotlight"
                  />
                </div>

                {/* Course Title */}
                <h3 className="text-[clamp(0.98rem,1.18cqw,1.2rem)] font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                  {course.title}
                </h3>

                {/* Location */}
                {course.location && (
                  <p className="flex items-center gap-1.5 text-[clamp(0.74rem,0.84cqw,0.84rem)] font-medium text-slate-500 dark:text-slate-400 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                    <span className="truncate">{course.location}</span>
                  </p>
                )}

                {/* Bottom row: Class pill + Price + Status */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <ClassPill classes={course.classes} size="sm" />
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[clamp(0.86rem,1cqw,1rem)] font-extrabold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                      {course.price}
                    </span>
                    <StatusPill
                      label={course.statusLabel}
                      tone={course.statusTone}
                      size="sm"
                    />
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </aside>
  );
});
