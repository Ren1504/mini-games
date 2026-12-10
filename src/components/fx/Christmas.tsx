"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { SketchBox } from "@/components/sketch/SketchBox";
import { SNOW_EVENT, SNOW_KEY } from "@/lib/season";

/**
 * Christmas decor. Everything here is hidden by CSS unless <html> has
 * data-xmas (set before first paint by seasonInitScript), so it costs
 * nothing out of season: no images, no fonts, no libraries.
 */

/** Shown only in season (written out in full for Tailwind's scanner). */
const XMAS_ONLY = "hidden [:root[data-xmas]_&]:block";

function subscribeSnow(onChange: () => void) {
  window.addEventListener(SNOW_EVENT, onChange);
  return () => window.removeEventListener(SNOW_EVENT, onChange);
}
const readSnow = () => {
  const d = document.documentElement.dataset;
  return d.xmas !== undefined && d.snow !== "off";
};

function useSnowOn() {
  return useSyncExternalStore(subscribeSnow, readSnow, () => false);
}

function setSnow(on: boolean) {
  const d = document.documentElement.dataset;
  if (on) delete d.snow;
  else d.snow = "off";
  try {
    if (on) window.localStorage.removeItem(SNOW_KEY);
    else window.localStorage.setItem(SNOW_KEY, "off");
  } catch {
    // Storage blocked: the choice still applies for this visit.
  }
  window.dispatchEvent(new Event(SNOW_EVENT));
}

/** A doodled six-armed snowflake. */
function Flake({ size = 16 }: { size?: number }) {
  return (
    <svg
      viewBox="-10 -10 20 20"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M0 -8.5V8.6M-7.4 -4.2L7.3 4.3M-7.3 4.2L7.4 -4.3M-2 -6.6L0 -4.6L2.1 -6.5M-2 6.6L0 4.7L2 6.7M-6.8 -1.4L-4 -2.3L-4.6 -5M6.8 1.4L4 2.2L4.7 5M-6.7 1.5L-4 2.3L-4.7 5M6.7 -1.5L4 -2.3L4.6 -5" />
    </svg>
  );
}

/** Same flakes every time: a fixed list, no randomness, no hydration mismatch. */
const FLAKES = Array.from({ length: 22 }, (_, i) => {
  // Cheap hash → [0, 1); scrambled so neighbours don't line up.
  const r = (n: number) => {
    const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return {
    left: `${((i + r(1)) / 22) * 100}%`,
    size: 9 + Math.round(r(2) * 9),
    duration: 11 + r(3) * 10,
    delay: -r(4) * 21,
    drift: `${Math.round((r(5) - 0.5) * 120)}px`,
    opacity: 0.45 + r(6) * 0.45,
  };
});

/**
 * Falling snow over the notebook. Transform-only CSS animation (stays on
 * the compositor), clicks pass through, and it is not mounted at all out
 * of season, while playing a game, or when the visitor turned it off.
 * Reduced-motion visitors never see it (CSS).
 */
export function Snow() {
  const on = useSnowOn();
  const pathname = usePathname() ?? "";
  const playing = /\/play$|\/room\//.test(pathname);
  if (!on || playing) return null;
  return (
    <div
      aria-hidden
      className="snow pointer-events-none fixed inset-0 z-20 overflow-hidden text-rule [:root[data-theme=dark]_&]:text-graphite"
    >
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="snowflake absolute -top-6 block"
          style={
            {
              left: f.left,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": f.drift,
            } as React.CSSProperties
          }
        >
          <Flake size={f.size} />
        </span>
      ))}
    </div>
  );
}

/** Snow on/off, next to the sound and theme toggles. Only shown in season. */
export function SnowToggle() {
  const on = useSnowOn();
  return (
    <button
      type="button"
      onClick={() => setSnow(!on)}
      aria-pressed={on}
      aria-label="Falling snow"
      title={on ? "Stop the snow" : "Let it snow"}
      className={`shrink-0 ${XMAS_ONLY}`}
    >
      <SketchBox
        seed="snow"
        shape="ellipse"
        className="relative grid size-10 place-items-center text-crayon-blue sm:size-12"
        inset={2}
      >
        <Flake size={24} />
        {!on && (
          <svg
            viewBox="0 0 24 24"
            className="absolute size-7 text-crayon-red"
            aria-hidden
          >
            <path
              d="M4 20L20 4"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </svg>
        )}
      </SketchBox>
    </button>
  );
}

/** A doodled Santa hat that sits on the logo's "D". */
export function SantaHat() {
  return (
    <svg
      viewBox="0 0 44 36"
      aria-hidden
      className={`pointer-events-none absolute -top-[0.42em] -left-[0.12em] h-[0.6em] w-[0.74em] -rotate-[16deg] ${XMAS_ONLY}`}
    >
      <path
        d="M6 26C9 14 17 5 28 5c6 0 9 5 10 12"
        fill="var(--color-crayon-red)"
        stroke="var(--color-graphite)"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path
        d="M6 26c10-3 22-4 32-9"
        fill="var(--color-crayon-red)"
        stroke="none"
      />
      <path
        d="M3 26.5c9-3.4 24-5.5 35-10.2 2.4 1.6 2.8 4.6 1.6 6.4-11 4.4-25 6.4-34.6 9.6-2.6-.6-3.6-3.6-2-5.8z"
        fill="#fffdf7"
        stroke="var(--color-graphite)"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <circle
        cx={39}
        cy={14}
        r={4.2}
        fill="#fffdf7"
        stroke="var(--color-graphite)"
        strokeWidth={1.6}
      />
    </svg>
  );
}

/** A string of doodled fairy lights along the top of the notebook. */
export function Garland() {
  const bulbs = [
    { x: 24, y: 11, c: "var(--color-crayon-red)" },
    { x: 72, y: 11, c: "var(--color-crayon-green)" },
    { x: 120, y: 11, c: "var(--color-crayon-yellow)" },
    { x: 168, y: 11, c: "var(--color-crayon-blue)" },
  ];
  return (
    <svg
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 top-0 -z-[1] h-6 w-full ${XMAS_ONLY}`}
    >
      <defs>
        <pattern
          id="xmas-garland"
          width={192}
          height={24}
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 3Q24 12 48 3T96 3T144 3T192 3"
            fill="none"
            stroke="var(--color-sketch)"
            strokeWidth={1.4}
          />
          {bulbs.map((b) => (
            <g key={b.x} transform={`translate(${b.x} ${b.y - 4})`}>
              <rect
                x={-2}
                y={0}
                width={4}
                height={3}
                fill="var(--color-sketch)"
              />
              <ellipse
                cx={0}
                cy={7.5}
                rx={3.6}
                ry={5}
                fill={b.c}
                stroke="var(--color-graphite)"
                strokeWidth={1}
              />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#xmas-garland)" />
    </svg>
  );
}
