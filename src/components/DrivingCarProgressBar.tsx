import { memo, useEffect, useRef } from 'react';

interface DrivingCarProgressBarProps {
  cycleKey: number;
  rotationIntervalMs: number;
  shouldAutoRotate: boolean;
  hasMultiplePages: boolean;
}

/**
 * Low-overhead, GPU-composited driving-school road progress indicator.
 * Both the colored road trail and the car live inside ONE single translate3d carrier
 * driven by a single Web Animation, making it physically impossible for the car and
 * the progress bar to ever drift out of sync at any position or frame rate.
 */
export const DrivingCarProgressBar = memo(function DrivingCarProgressBar({
  cycleKey,
  rotationIntervalMs,
  shouldAutoRotate,
  hasMultiplePages,
}: DrivingCarProgressBarProps) {
  const carrierRef = useRef<HTMLDivElement | null>(null);
  const animationRef = useRef<Animation | null>(null);
  const shouldAutoRotateRef = useRef(shouldAutoRotate);
  shouldAutoRotateRef.current = shouldAutoRotate;

  // Start / restart the single unified GPU compositor animation cleanly on each slide cycle
  useEffect(() => {
    const carrierEl = carrierRef.current;
    if (!carrierEl) return;

    animationRef.current?.cancel();
    animationRef.current = null;

    if (!hasMultiplePages || typeof carrierEl.animate !== 'function') {
      carrierEl.style.transform = 'translate3d(0%, 0, 0)';
      return;
    }

    const anim = carrierEl.animate(
      [
        { transform: 'translate3d(0%, 0, 0)' },
        { transform: 'translate3d(100%, 0, 0)' },
      ],
      {
        duration: Math.max(250, rotationIntervalMs),
        easing: 'linear',
        fill: 'forwards',
      },
    );

    animationRef.current = anim;

    if (!shouldAutoRotateRef.current) {
      anim.pause();
    }

    return () => {
      anim.cancel();
      animationRef.current = null;
    };
  }, [cycleKey, rotationIntervalMs, hasMultiplePages]);

  // Pause / resume seamlessly in lockstep with the slideshow timer
  useEffect(() => {
    const anim = animationRef.current;
    if (!anim) return;
    if (shouldAutoRotate) {
      if (anim.playState === 'paused') {
        anim.play();
      }
    } else if (anim.playState === 'running') {
      anim.pause();
    }
  }, [shouldAutoRotate]);

  return (
    <div
      data-testid="car-progress-track"
      className="shrink-0 relative h-7 w-full select-none flex items-end overflow-hidden [contain:layout_style_paint]"
      aria-hidden="true"
    >
      {/* Static road base with subtle dashed lane markings */}
      <div className="relative h-2.5 w-full rounded-full bg-slate-200/95 dark:bg-slate-800/95 border border-slate-300/60 dark:border-slate-700/70">
        <div
          className="absolute inset-x-2 top-1/2 -translate-y-1/2 h-[1.5px] opacity-65 dark:opacity-45"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to right, rgba(148,163,184,0.85) 0 10px, transparent 10px 20px)',
          }}
        />
      </div>

      {/* Finish flag / destination marker at the right end of the road */}
      <div
        className="pointer-events-none absolute right-0.5 bottom-2.5 flex flex-col items-center opacity-55 dark:opacity-65"
        aria-hidden="true"
      >
        <span className="block w-1.5 h-1.5 rounded-[1px] bg-[#D91A21]" />
        <span className="block w-[1.5px] h-2 bg-slate-400 dark:bg-slate-500" />
      </div>

      {/*
        Single unified GPU-composited carrier spanning (100% - 48px):
        - The colored trail extends left from the car's center (+22px) all the way past the left edge,
          clipped cleanly by overflow-hidden on the outer track.
        - The 48px car sits at left: 0 of this exact same moving element.
        Result: trail tip is permanently locked to the car's chassis at every pixel from 0% to 100%.
      */}
      <div className="pointer-events-none absolute left-0 right-[48px] inset-y-0">
        <div
          ref={carrierRef}
          data-testid="driving-car"
          className="relative w-full h-full will-change-transform [backface-visibility:hidden]"
          style={{ transform: 'translate3d(0%, 0, 0)' }}
        >
          {/* Filled road trail locked directly to the car's chassis (+22px from car left edge) */}
          <div
            data-testid="rotation-progress-bar"
            className="absolute bottom-[1px] h-[8px] rounded-r-full bg-gradient-to-r from-[#F5B400] via-[#ea7b14] to-[#D91A21]"
            style={{
              left: '-100%',
              width: 'calc(100% + 22px)',
            }}
          />

          {/* Sleek modern white driving-school car with BOB yellow & Centrum red side stripes */}
          <div className="absolute left-0 bottom-[3px] w-[48px] h-6 flex items-end">
            <svg
              viewBox="0 0 60 28"
              className="w-[48px] h-[23px] overflow-visible"
              fill="none"
            >
              {/* Lightweight vector ground shadow */}
              <ellipse
                cx="30"
                cy="25.8"
                rx="23.5"
                ry="1.7"
                fill="#0F172A"
                opacity="0.22"
              />

              {/* Soft warm headlight beam ahead of the car */}
              <path
                d="M55 15.8 L67 12.2 L67 21.4 L55 19.6 Z"
                fill="url(#headlightBeam)"
                opacity={shouldAutoRotate ? 0.85 : 0.35}
              />

              {/* Sleek modern white/pearl hatchback body */}
              <path
                d="M5.5 18.8 V14.6 C5.5 12.9 6.6 11.7 8.4 11.3 L14.2 10.3 L19.8 6.4 C21.2 5.4 22.9 4.9 24.7 4.9 H34.2 C36.2 4.9 38.1 5.7 39.6 7.0 L44.8 11.5 L51.8 12.4 C54.1 12.7 55.8 14.5 55.8 16.8 V19.0 C55.8 20.5 54.6 21.6 53.1 21.6 H8.4 C6.8 21.6 5.5 20.4 5.5 18.8 Z"
                fill="#FFFFFF"
                stroke="#1E293B"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />

              {/* Subtle lower body shading for depth */}
              <path
                d="M7.2 18.6 H54.1 V19.1 C54.1 20.0 53.4 20.7 52.5 20.7 H8.8 C7.9 20.7 7.2 20.0 7.2 19.1 V18.6 Z"
                fill="#E2E8F0"
              />

              {/* Sleek dark tinted cabin windows */}
              <path
                d="M17.2 11.3 L21.4 7.8 C22.1 7.2 23.0 6.9 23.9 6.9 H28.4 V11.3 H17.2 Z"
                fill="#1E293B"
              />
              <path
                d="M30.2 6.9 H34.1 C35.2 6.9 36.2 7.3 37.0 8.0 L41.2 11.3 H30.2 V6.9 Z"
                fill="#1E293B"
              />
              {/* Subtle glass highlight on front windshield */}
              <path
                d="M35.2 7.8 L38.6 10.6"
                stroke="#94A3B8"
                strokeWidth="0.95"
                strokeLinecap="round"
                opacity="0.8"
              />

              {/* Two-tone BOB yellow & Centrum red driving-school side livery */}
              <path
                d="M12.5 15.6 H33.5"
                stroke="#F5B400"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M35.5 15.6 H48.5"
                stroke="#D91A21"
                strokeWidth="2.1"
                strokeLinecap="round"
              />

              {/* Headlight & LED taillight */}
              <rect
                x="52.4"
                y="14.4"
                width="3.0"
                height="3.1"
                rx="1.1"
                fill="#FEF08A"
                stroke="#1E293B"
                strokeWidth="0.6"
              />
              <rect x="5.9" y="13.8" width="2.4" height="3.3" rx="0.9" fill="#D91A21" />

              {/* Crisp static alloy wheels */}
              <g>
                <circle cx="16.8" cy="21.7" r="4.7" fill="#0F172A" />
                <circle cx="16.8" cy="21.7" r="2.3" fill="#CBD5E1" />
                <circle cx="16.8" cy="21.7" r="0.9" fill="#475569" />
              </g>
              <g>
                <circle cx="44.2" cy="21.7" r="4.7" fill="#0F172A" />
                <circle cx="44.2" cy="21.7" r="2.3" fill="#CBD5E1" />
                <circle cx="44.2" cy="21.7" r="0.9" fill="#475569" />
              </g>

              <defs>
                <linearGradient
                  id="headlightBeam"
                  x1="55"
                  y1="17"
                  x2="67"
                  y2="17"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#FDE047" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
});
