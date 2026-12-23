import { useEffect, useRef, useState } from 'react';
import { RefreshCw, RotateCcw, Upload, X } from 'lucide-react';
import type { Company } from '../types/course.ts';

interface DataSettingsModalProps {
  open: boolean;
  onClose: () => void;
  source: 'live' | 'fallback' | 'manual';
  fetchedAt: string;
  courseCount: number;
  bobCount: number;
  centrumCount: number;
  warnings: string[];
  isSyncing: boolean;
  onRefreshLive: () => Promise<void>;
  onImportManual: (content: string, company: Company) => { ok: boolean; message: string };
  onResetFallback: () => void;
  preferSvgLogos: boolean;
  onTogglePreferSvg: (prefer: boolean) => void;
  onUploadLogo: (company: Company, dataUrl: string) => void;
  onResetLogos: () => void;
  hasCustomLogos: boolean;
}

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function DataSettingsModal({
  open,
  onClose,
  source,
  fetchedAt,
  courseCount,
  bobCount,
  centrumCount,
  warnings,
  isSyncing,
  onRefreshLive,
  onImportManual,
  onResetFallback,
  preferSvgLogos,
  onTogglePreferSvg,
  onUploadLogo,
  onResetLogos,
  hasCustomLogos,
}: DataSettingsModalProps) {
  const [pasteContent, setPasteContent] = useState('');
  const [importCompany, setImportCompany] = useState<Company>('BOB');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setFeedback(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const formattedSync = (() => {
    const dt = new Date(fetchedAt);
    if (Number.isNaN(dt.getTime())) return fetchedAt;
    return new Intl.DateTimeFormat('no-NO', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(dt);
  })();

  const handleFileImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportManual(text, importCompany);
      setFeedback({ type: result.ok ? 'ok' : 'err', text: result.message });
    };
    reader.readAsText(file);
  };

  const handlePasteSubmit = () => {
    const result = onImportManual(pasteContent, importCompany);
    setFeedback({ type: result.ok ? 'ok' : 'err', text: result.message });
    if (result.ok) {
      setPasteContent('');
    }
  };

  const handleLogoFile = (company: Company, file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setFeedback({
        type: 'err',
        text: 'Velg en PNG-, JPG- eller WebP-bildefil for logo.',
      });
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setFeedback({
        type: 'err',
        text: 'Logofilen må være under 2 MB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadLogo(company, reader.result);
        setFeedback({ type: 'ok', text: `Oppdaterte logo for ${company}.` });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 id="settings-modal-title" className="text-lg font-extrabold tracking-tight">
              Kursdata og logoer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Automatisk oppdatering hvert 5. minutt fra BOB og Centrum
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Lukk vindu"
            className="flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-6">
          {/* Live sync status */}
          <section className="flex flex-col gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {source === 'live'
                    ? 'Henter direkte fra nettsidene'
                    : source === 'manual'
                      ? 'Viser manuelt importerte kurs'
                      : 'Viser innebygd 2027-kursoversikt'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  Sist oppdatert: {formattedSync} · {courseCount} kurs ({bobCount} BOB, {centrumCount} Centrum)
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  setFeedback(null);
                  await onRefreshLive();
                }}
                disabled={isSyncing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5B400] text-[#18181B] font-bold text-sm hover:brightness-95 disabled:opacity-60 transition whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                {isSyncing ? 'Oppdaterer…' : 'Oppdater nå'}
              </button>
            </div>

            {warnings.length > 0 && (
              <div className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2">
                {warnings.join(' ')}
              </div>
            )}
          </section>

          {/* Logo management */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Logoer (topplinje og kurskort)
              </h3>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferSvgLogos}
                    onChange={(e) => onTogglePreferSvg(e.target.checked)}
                    className="rounded border-slate-300 accent-[#F5B400]"
                  />
                  Bruk innebygd vektorlogo (SVG)
                </label>
                {hasCustomLogos && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetLogos();
                      setFeedback({ type: 'ok', text: 'Tilbakestilte til standardlogoer.' });
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Tilbakestill
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border-2 border-[#F5B400] bg-white dark:bg-slate-900 cursor-pointer hover:bg-amber-50/40 dark:hover:bg-slate-800/80 transition">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Last opp bob.png
                </span>
                <Upload className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    handleLogoFile('BOB', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border-2 border-[#D91A21] bg-white dark:bg-slate-900 cursor-pointer hover:bg-red-50/40 dark:hover:bg-slate-800/80 transition">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Last opp centrum.png
                </span>
                <Upload className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    handleLogoFile('Centrum', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </section>

          {/* Manual JSON / HTML fallback import */}
          <section className="flex flex-col gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Manuell import (JSON eller TABSweb HTML)
              </h3>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Standard skole ved HTML-import"
                  value={importCompany}
                  onChange={(e) => setImportCompany(e.target.value as Company)}
                  className="text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                >
                  <option value="BOB">BOB</option>
                  <option value="Centrum">Centrum</option>
                </select>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Velg fil
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.html,.htm,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileImport(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            <textarea
              rows={3}
              value={pasteContent}
              onChange={(e) => setPasteContent(e.target.value)}
              placeholder="Lim inn JSON-kursliste eller kildekode (HTML) fra kursoversikt-siden..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-2 focus:outline-[#F5B400]"
            />

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  onResetFallback();
                  setFeedback({
                    type: 'ok',
                    text: 'Tilbakestilte til innebygd 2027-datasett.',
                  });
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
              >
                Bruk innebygd 2027-oversikt
              </button>
              <button
                type="button"
                onClick={handlePasteSubmit}
                disabled={!pasteContent.trim()}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs disabled:opacity-40 hover:opacity-90 transition"
              >
                Importer tekst
              </button>
            </div>
          </section>

          {feedback && (
            <div
              role="status"
              className={`text-xs font-semibold rounded-xl px-3.5 py-2.5 border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800/60'
                  : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-200 dark:border-red-800/60'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
