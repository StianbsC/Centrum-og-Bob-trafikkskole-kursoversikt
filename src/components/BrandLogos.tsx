import { memo, useState } from 'react';
import type { Company } from '../types/course.ts';

const ASSET_BASE = import.meta.env.BASE_URL || './';

export const DEFAULT_LOGO_ASSETS: Record<Company, string> = {
  BOB: `${ASSET_BASE}assets/bob-logo.webp`,
  Centrum: `${ASSET_BASE}assets/centrum-logo.webp`,
};

/**
 * Crisp built-in inline SVG fallback for BOB:
 * Bold rounded lowercase "bob" in #F5B400 above tracked "TRAFIKKSKOLE" in #1E1E1E.
 */
export function BobLogoSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 140"
      role="img"
      aria-label="BOB"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <text
        x="180"
        y="94"
        textAnchor="middle"
        fill="#F5B400"
        fontFamily="'Plus Jakarta Sans', 'Arial Rounded MT Bold', system-ui, sans-serif"
        fontWeight="800"
        fontSize="108"
        letterSpacing="-3"
      >
        bob
      </text>
      <text
        x="180"
        y="126"
        textAnchor="middle"
        fill="#1E1E1E"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        fontWeight="600"
        fontSize="21"
        letterSpacing="7.5"
      >
        TRAFIKKSKOLE
      </text>
    </svg>
  );
}

/**
 * Crisp built-in inline SVG fallback for Centrum:
 * Sweeping dark #231F20 crescent swoosh (tapered tip at top-right, flat horizontal cut
 * at bottom-right), bold italic CENTRUM (larger C) in #D91A21, three tapered horizontal
 * speed lines on the left, and italic TRAFIKKSKOLER in #231F20 inside a generous viewBox.
 */
export function CentrumLogoSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 540 240"
      role="img"
      aria-label="Centrum"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Sweeping dark crescent swoosh: tapered tip at top-right, flat horizontal cut at bottom-right */}
      <path
        d="M 224 44 C 166 8 76 14 38 78 C 4 136 22 206 86 226 C 148 246 218 222 248 166 L 218 166 C 192 204 138 222 92 204 C 44 186 28 132 54 84 C 82 34 162 20 224 44 Z"
        fill="#231F20"
      />

      {/* Bold italic CENTRUM with larger C in #D91A21 */}
      <g transform="skewX(-11)">
        <text
          x="130"
          y="132"
          fill="#D91A21"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontWeight="800"
          fontSize="94"
          letterSpacing="-2"
        >
          C
        </text>
        <text
          x="194"
          y="132"
          fill="#D91A21"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontWeight="800"
          fontSize="74"
          letterSpacing="-1"
        >
          ENTRUM
        </text>
      </g>

      {/* Three tapered horizontal speed lines on the left */}
      <polygon points="106,149 216,147.2 216,150.8" fill="#231F20" />
      <polygon points="136,160 214,158.2 214,161.8" fill="#231F20" />
      <polygon points="168,171 212,169.3 212,172.7" fill="#231F20" />

      {/* Italic TRAFIKKSKOLER in #231F20 */}
      <g transform="skewX(-11)">
        <text
          x="252"
          y="173"
          fill="#231F20"
          fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
          fontWeight="800"
          fontSize="35"
          letterSpacing="1"
        >
          TRAFIKKSKOLER
        </text>
      </g>
    </svg>
  );
}

interface LogoCardProps {
  company: Company;
  customSrc?: string | null;
  preferSvg?: boolean;
  compact?: boolean;
}

export const LogoCard = memo(function LogoCard({
  company,
  customSrc,
  preferSvg = false,
  compact = false,
}: LogoCardProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const isBob = company === 'BOB';
  const borderColor = isBob ? 'border-[#F5B400]' : 'border-[#D91A21]';
  const defaultSrc = DEFAULT_LOGO_ASSETS[company];
  const activeSrc = customSrc || defaultSrc;
  const showImage = !preferSvg && activeSrc && failedSrc !== activeSrc;

  return (
    <div
      className={`relative flex items-center justify-center bg-white rounded-xl border-2 ${borderColor} shadow-xs overflow-hidden shrink-0 select-none ${
        compact
          ? 'h-[clamp(40px,5.4cqh,62px)] w-[clamp(84px,22cqw,164px)] px-1.5 @[640px]:px-2 py-1'
          : 'h-[clamp(52px,6.8cqh,74px)] w-[clamp(146px,13.5cqw,210px)] px-2.5 py-1'
      }`}
      aria-label={company}
    >
      {showImage ? (
        <img
          src={activeSrc}
          alt={company}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(activeSrc)}
          className="h-[88%] w-auto max-w-[94%] object-contain object-center block"
        />
      ) : isBob ? (
        <BobLogoSvg className="w-[90%] h-[88%]" />
      ) : (
        <CentrumLogoSvg className="w-[94%] h-[92%]" />
      )}
    </div>
  );
});

export interface LogoConfig {
  customBobLogo: string | null;
  customCentrumLogo: string | null;
  preferSvgLogos: boolean;
}

interface MiniLogoBadgeProps {
  company: Company;
  logoConfig: LogoConfig;
  variant?: 'row' | 'compact' | 'spotlight' | 'footer' | 'micro';
}

/**
 * Prominent white logo card with solid 2px brand border and soft brand accent ring
 * used as the sole course administrator indicator on every spotlight, schedule, and enrollment card.
 */
export const MiniLogoBadge = memo(function MiniLogoBadge({
  company,
  logoConfig,
  variant = 'row',
}: MiniLogoBadgeProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const isBob = company === 'BOB';
  const brandStyle = isBob
    ? 'border-[#F5B400] ring-[#F5B400]/20 dark:ring-[#F5B400]/30'
    : 'border-[#D91A21] ring-[#D91A21]/20 dark:ring-[#D91A21]/30';
  const customSrc = isBob ? logoConfig.customBobLogo : logoConfig.customCentrumLogo;
  const activeSrc = customSrc || DEFAULT_LOGO_ASSETS[company];
  const showImage = !logoConfig.preferSvgLogos && activeSrc && failedSrc !== activeSrc;

  const sizeClasses =
    variant === 'row'
      ? 'h-[clamp(38px,4.5cqh,48px)] w-[clamp(90px,7.6cqw,114px)] px-1.5 py-0.5 rounded-xl'
      : variant === 'spotlight'
        ? 'h-[28px] w-[66px] @[640px]:h-[clamp(34px,4cqh,44px)] @[640px]:w-[clamp(82px,7.2cqw,106px)] px-1 @[640px]:px-1.5 py-0.5 rounded-lg @[640px]:rounded-xl'
        : variant === 'footer'
          ? 'h-[24px] w-[60px] @[640px]:h-[clamp(28px,3.1cqh,38px)] @[640px]:w-[clamp(72px,6.6cqw,96px)] px-1 py-0.5 rounded-md @[640px]:rounded-lg'
          : variant === 'micro'
            ? 'h-[20px] w-[50px] px-1 py-0.5 rounded-md'
            : 'h-[26px] w-[62px] @[640px]:h-[clamp(32px,3.2cqw,40px)] @[640px]:w-[clamp(76px,8.2cqw,98px)] px-1 @[640px]:px-1.5 py-0.5 rounded-lg';

  return (
    <span
      role="img"
      aria-label={company}
      title={company}
      className={`inline-flex items-center justify-center bg-white border-2 ring-2 shadow-xs overflow-hidden shrink-0 select-none ${brandStyle} ${sizeClasses}`}
    >
      {showImage ? (
        <img
          src={activeSrc}
          alt={company}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(activeSrc)}
          className="h-[88%] w-auto max-w-[94%] object-contain object-center block"
        />
      ) : isBob ? (
        <BobLogoSvg className="w-[94%] h-[92%]" />
      ) : (
        <CentrumLogoSvg className="w-[96%] h-[94%]" />
      )}
    </span>
  );
});


