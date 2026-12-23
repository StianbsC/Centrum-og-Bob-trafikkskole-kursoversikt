import { useState } from 'react';
import type { Company } from '../types/course.ts';

const ASSET_BASE = import.meta.env.BASE_URL || './';

export const DEFAULT_LOGO_ASSETS: Record<Company, string> = {
  BOB: `${ASSET_BASE}assets/aistudio/332283284_6146841438671145_6153102591237374175_n_cfebfaa4.jpg`,
  Centrum: `${ASSET_BASE}assets/aistudio/Gemini_Generated_Image_8c1307f3c3e8f742_11af36ea.jpeg`,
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

export function LogoCard({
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
  const usingDefaultBobSquare = !customSrc && isBob;
  const showImage = !preferSvg && activeSrc && failedSrc !== activeSrc;

  return (
    <div
      className={`relative flex items-center justify-center bg-white rounded-xl border-2 ${borderColor} shadow-xs overflow-hidden shrink-0 select-none ${
        compact
          ? 'h-[clamp(40px,5.4dvh,62px)] w-[clamp(84px,22vw,164px)] px-1.5 sm:px-2 py-1'
          : 'h-[clamp(52px,6.8dvh,74px)] w-[clamp(146px,13.5vw,210px)] px-2.5 py-1'
      }`}
      aria-label={company}
    >
      {showImage ? (
        usingDefaultBobSquare ? (
          <div className="h-[88%] max-w-[92%] aspect-[2/1] overflow-hidden flex items-center justify-center">
            <img
              src={activeSrc}
              alt={company}
              referrerPolicy="no-referrer"
              onError={() => setFailedSrc(activeSrc)}
              className="w-full h-auto max-w-none block"
            />
          </div>
        ) : (
          <img
            src={activeSrc}
            alt={company}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(activeSrc)}
            className="h-[92%] w-auto max-w-[94%] object-contain object-center block"
          />
        )
      ) : isBob ? (
        <BobLogoSvg className="w-[90%] h-[88%]" />
      ) : (
        <CentrumLogoSvg className="w-[94%] h-[92%]" />
      )}
    </div>
  );
}

export interface LogoConfig {
  customBobLogo: string | null;
  customCentrumLogo: string | null;
  preferSvgLogos: boolean;
}

interface MiniLogoBadgeProps {
  company: Company;
  logoConfig: LogoConfig;
  variant?: 'row' | 'compact' | 'spotlight';
}

/**
 * Prominent white logo card with solid 2px brand border and soft brand accent ring
 * used as the sole course administrator indicator on every spotlight and schedule card.
 */
export function MiniLogoBadge({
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
  const usingDefaultBobSquare = !customSrc && isBob;
  const showImage = !logoConfig.preferSvgLogos && activeSrc && failedSrc !== activeSrc;

  const sizeClasses =
    variant === 'row'
      ? 'h-[clamp(38px,4.5dvh,48px)] w-[clamp(90px,7.6vw,114px)] px-1.5 py-0.5 rounded-xl'
      : variant === 'spotlight'
        ? 'h-[28px] w-[66px] sm:h-[clamp(34px,4dvh,44px)] sm:w-[clamp(82px,7.2vw,106px)] px-1 sm:px-1.5 py-0.5 rounded-lg sm:rounded-xl'
        : 'h-[26px] w-[62px] sm:h-[clamp(32px,3.2vw,40px)] sm:w-[clamp(76px,8.2vw,98px)] px-1 sm:px-1.5 py-0.5 rounded-lg';

  return (
    <span
      role="img"
      aria-label={company}
      title={company}
      className={`inline-flex items-center justify-center bg-white border-2 ring-2 shadow-xs overflow-hidden shrink-0 select-none ${brandStyle} ${sizeClasses}`}
    >
      {showImage ? (
        usingDefaultBobSquare ? (
          <span className="h-[92%] max-w-[96%] aspect-[2/1] overflow-hidden flex items-center justify-center">
            <img
              src={activeSrc}
              alt={company}
              referrerPolicy="no-referrer"
              onError={() => setFailedSrc(activeSrc)}
              className="w-full h-auto max-w-none block"
            />
          </span>
        ) : (
          <img
            src={activeSrc}
            alt={company}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(activeSrc)}
            className="h-[94%] w-auto max-w-[96%] object-contain object-center block"
          />
        )
      ) : isBob ? (
        <BobLogoSvg className="w-[94%] h-[92%]" />
      ) : (
        <CentrumLogoSvg className="w-[96%] h-[94%]" />
      )}
    </span>
  );
}


