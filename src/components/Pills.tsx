import type { StatusTone } from '../types/course.ts';

export function ClassPill({
  classes,
  size = 'md',
}: {
  classes: string[];
  size?: 'sm' | 'md';
}) {
  if (!classes.length) return null;
  const label = classes.join(' · ');

  const sizeClasses =
    size === 'sm'
      ? 'px-2 py-0.5 text-[clamp(11px,0.85cqw,12px)]'
      : 'px-2.5 py-1 text-[clamp(11px,0.92cqw,13px)]';

  return (
    <span
      className={`inline-flex items-center justify-center max-w-full rounded-full font-semibold leading-tight whitespace-nowrap shrink-0 bg-slate-100 text-slate-700 border border-slate-200/80 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 ${sizeClasses}`}
    >
      <span className="truncate">{label}</span>
    </span>
  );
}

export function StatusPill({
  label,
  tone,
  size = 'md',
}: {
  label: string;
  tone: StatusTone;
  size?: 'sm' | 'md';
}) {
  const toneClasses =
    tone === 'full'
      ? 'bg-red-100 text-red-800 border-red-200/80 dark:bg-red-950/70 dark:text-red-200 dark:border-red-800/70'
      : tone === 'low'
        ? 'bg-amber-100 text-amber-900 border-amber-200/90 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800/70'
        : 'bg-emerald-100 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800/70';

  const sizeClasses =
    size === 'sm'
      ? 'px-2.5 py-0.5 text-[clamp(11px,0.85cqw,12px)]'
      : 'px-3 py-1 text-[clamp(12px,0.95cqw,14px)]';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border font-bold leading-none whitespace-nowrap shrink-0 tabular-nums ${toneClasses} ${sizeClasses}`}
    >
      {label}
    </span>
  );
}
