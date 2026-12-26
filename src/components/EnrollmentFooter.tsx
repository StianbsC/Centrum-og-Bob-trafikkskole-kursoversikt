import { memo } from 'react';
import { Globe, Phone, QrCode } from 'lucide-react';
import { ENROLLMENT_QR_SVGS } from '../data/enrollmentQr.ts';
import { MiniLogoBadge, type LogoConfig } from './BrandLogos.tsx';

interface EnrollmentChannel {
  company: 'BOB' | 'Centrum';
  url: string;
  displayUrl: string;
  shortUrl: string;
  phone: string;
  telHref: string;
  accentBar: string;
  accentBorder: string;
  accentBg: string;
}

const ENROLLMENT_CHANNELS: readonly EnrollmentChannel[] = [
  {
    company: 'Centrum',
    url: 'https://tut-tut.no/kursoversikt',
    displayUrl: 'tut-tut.no/kursoversikt',
    shortUrl: 'tut-tut.no',
    phone: '33 31 04 68',
    telHref: 'tel:+4733310468',
    accentBar: 'bg-[#D91A21]',
    accentBorder: 'border-[#D91A21]/65 dark:border-[#D91A21]/70',
    accentBg: 'bg-[#D91A21]/[0.06] dark:bg-[#D91A21]/[0.10]',
  },
  {
    company: 'BOB',
    url: 'https://bobtrafikkskoletonsberg.no/kursoversikt',
    displayUrl: 'bobtrafikkskoletonsberg.no/kursoversikt',
    shortUrl: 'bobtrafikkskoletonsberg.no',
    phone: '46 68 23 00',
    telHref: 'tel:+4746682300',
    accentBar: 'bg-[#F5B400]',
    accentBorder: 'border-[#F5B400]/75 dark:border-[#F5B400]/70',
    accentBg: 'bg-[#F5B400]/[0.07] dark:bg-[#F5B400]/[0.10]',
  },
];

function QrBadge({
  company,
  url,
  className = '',
}: {
  company: 'BOB' | 'Centrum';
  url: string;
  className?: string;
}) {
  const { size, path } = ENROLLMENT_QR_SVGS[company];
  const quiet = 2;
  const viewBoxSize = size + quiet * 2;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Skann eller åpne påmeldingsside for ${company}`}
      className={`shrink-0 flex items-center justify-center bg-white rounded-lg border border-slate-200 p-0.5 shadow-2xs ${className}`}
    >
      <svg
        viewBox={`${-quiet} ${-quiet} ${viewBoxSize} ${viewBoxSize}`}
        className="w-full h-full block"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`QR-kode for påmelding hos ${company}`}
      >
        <rect
          x={-quiet}
          y={-quiet}
          width={viewBoxSize}
          height={viewBoxSize}
          fill="#FFFFFF"
        />
        <path d={path} fill="#0F172A" />
      </svg>
    </a>
  );
}

interface EnrollmentFooterProps {
  isPortrait: boolean;
  isVeryShort: boolean;
  logoConfig: LogoConfig;
  showCentrum: boolean;
  showBob: boolean;
}

export const EnrollmentFooter = memo(function EnrollmentFooter({
  isPortrait,
  isVeryShort,
  logoConfig,
  showCentrum,
  showBob,
}: EnrollmentFooterProps) {
  const visibleChannels = ENROLLMENT_CHANNELS.filter(
    (ch) => (ch.company === 'Centrum' && showCentrum) || (ch.company === 'BOB' && showBob),
  );
  const isSingleChannel = visibleChannels.length === 1;

  if (isVeryShort) {
    return (
      <footer
        data-testid="enrollment-footer"
        className="shrink-0 flex items-center justify-center bg-white dark:bg-[#111827] border-t border-slate-200/90 dark:border-slate-800 py-1.5 px-3"
      >
        <div className="flex items-center justify-center flex-wrap gap-x-5 gap-y-1 text-[clamp(0.72rem,0.95cqw,0.88rem)] text-slate-600 dark:text-slate-300">
          <span className="font-extrabold text-slate-900 dark:text-white">
            Meld deg på:
          </span>
          {visibleChannels.map((ch) => (
            <span key={ch.company} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <MiniLogoBadge
                company={ch.company}
                logoConfig={logoConfig}
                variant="micro"
              />
              <a
                href={ch.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-700 dark:text-slate-200 hover:underline"
              >
                {ch.shortUrl}
              </a>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <a
                href={ch.telHref}
                className="inline-flex items-center gap-1 font-extrabold text-slate-900 dark:text-white tabular-nums hover:underline"
              >
                <Phone className="w-3 h-3 opacity-75" aria-hidden="true" />
                {ch.phone}
              </a>
            </span>
          ))}
        </div>
      </footer>
    );
  }

  return (
    <footer
      data-testid="enrollment-footer"
      className={`shrink-0 bg-white dark:bg-[#111827] border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-4px_16px_rgba(15,23,42,0.04)] ${
        isPortrait
          ? 'px-[clamp(14px,3cqw,32px)] py-[clamp(8px,1cqh,14px)]'
          : 'px-[clamp(18px,2.2cqw,36px)] py-[clamp(7px,0.95cqh,12px)]'
      }`}
    >
      <div
        className={`flex ${
          isPortrait
            ? 'flex-col gap-[clamp(6px,0.75cqh,10px)]'
            : 'flex-row items-center justify-between gap-[clamp(12px,1.8cqw,28px)]'
        }`}
      >
        {/* Action Callout: Tells passers-by immediately how to enroll */}
        <div
          className={`flex ${
            isPortrait
              ? 'items-baseline justify-between gap-x-2 gap-y-0.5 flex-wrap'
              : 'flex-col justify-center shrink-0'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1.5 font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap ${
              isPortrait
                ? 'text-[0.82rem] @[640px]:text-[clamp(0.95rem,1.9cqw,1.25rem)]'
                : 'text-[clamp(0.9rem,1.15cqw,1.18rem)]'
            }`}
          >
            <QrCode className="w-[1.05em] h-[1.05em] text-slate-700 dark:text-slate-200 shrink-0" aria-hidden="true" />
            Meld deg på kurs
          </span>
          <span
            className={`font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap ${
              isPortrait
                ? 'text-[0.66rem] @[640px]:text-[clamp(0.76rem,1.45cqw,0.96rem)]'
                : 'text-[clamp(0.7rem,0.85cqw,0.88rem)]'
            }`}
          >
            Skann QR, besøk nettsiden eller ring
          </span>
        </div>

        {/* Brand-Coded Enrollment Card(s) with Scannable QR + Direct URL + Phone */}
        <div
          className={`grid grid-cols-1 ${
            isSingleChannel ? '' : '@[640px]:grid-cols-2'
          } gap-1.5 @[640px]:gap-[clamp(10px,1.2cqw,18px)] ${
            isPortrait
              ? 'w-full'
              : isSingleChannel
                ? 'flex-1 max-w-[580px]'
                : 'flex-1 max-w-[1160px]'
          }`}
        >
          {visibleChannels.map((ch) => (
            <div
              key={ch.company}
              className={`flex items-center gap-2 @[640px]:gap-[clamp(10px,1.1cqw,16px)] rounded-xl border-2 ${ch.accentBorder} ${ch.accentBg} px-2 py-1 @[640px]:px-[clamp(10px,1.1cqw,16px)] @[640px]:py-[clamp(6px,0.75cqh,10px)] min-w-0`}
            >
              <QrBadge
                company={ch.company}
                url={ch.url}
                className={
                  isPortrait
                    ? 'w-9 h-9 @[640px]:w-[clamp(50px,6.8cqw,74px)] @[640px]:h-[clamp(50px,6.8cqw,74px)]'
                    : 'w-[clamp(46px,5.2cqh,62px)] h-[clamp(46px,5.2cqh,62px)]'
                }
              />

              <div className="min-w-0 flex-1 flex flex-col justify-center gap-1">
                <div className="flex items-center justify-between gap-2">
                  <MiniLogoBadge
                    company={ch.company}
                    logoConfig={logoConfig}
                    variant="footer"
                  />
                  <a
                    href={ch.telHref}
                    className={`inline-flex items-center gap-1 font-extrabold text-slate-900 dark:text-white tabular-nums whitespace-nowrap hover:underline ${
                      isPortrait
                        ? 'text-[0.76rem] @[640px]:text-[clamp(0.86rem,1.65cqw,1.14rem)]'
                        : 'text-[clamp(0.82rem,1.05cqw,1.06rem)]'
                    }`}
                  >
                    <Phone className="w-[0.95em] h-[0.95em] opacity-75 shrink-0" aria-hidden="true" />
                    {ch.phone}
                  </a>
                </div>

                <a
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white truncate ${
                    isPortrait
                      ? 'text-[0.68rem] @[640px]:text-[clamp(0.76rem,1.45cqw,0.98rem)]'
                      : 'text-[clamp(0.74rem,0.94cqw,0.94rem)]'
                  }`}
                >
                  <Globe className="w-[0.95em] h-[0.95em] opacity-65 shrink-0" aria-hidden="true" />
                  <span className="truncate">{ch.displayUrl}</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
});
