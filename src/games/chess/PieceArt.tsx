"use client";

import { RoughPaths } from "@/components/sketch/Rough";
import { sketch, type SketchOptions } from "@/lib/rough";
import type { Color, PieceSymbol } from "@/shared/chess/rules";

/**
 * "Inked Staunton" chess pieces: tall tournament shapes drawn in wobbly
 * ink on a 48×48 grid, with one soft shadow down the right side. Colors
 * are fixed (not theme tokens) so the pieces stay black and white on the
 * green board in both light and dark mode.
 */
export const PIECE_INK = "#2b2b2b";
export const PIECE_PAPER = "#fffaf0";

const TONES: Record<
  Color,
  { fill: string; shade: string; line: string; outline: string }
> = {
  w: {
    fill: PIECE_PAPER,
    shade: "#d9cfbc",
    line: PIECE_INK,
    outline: PIECE_INK,
  },
  b: { fill: "#34312f", shade: "#6b6560", line: "#f3ead8", outline: "#171615" },
};

/**
 * One layer of a piece, drawn back to front:
 *   body:  filled and outlined
 *   shade: soft shadow, no outline
 *   line:  thin detail in the opposite color, with its width
 *   dot:   small solid detail (the knight's eye)
 */
type Layer = readonly [
  kind: "body" | "shade" | "line" | "dot",
  d: string,
  width?: number,
];

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;

/** The two-step foot every piece stands on, and its shadow (on top). */
const BASE: readonly Layer[] = [
  [
    "body",
    "M10.5 44.5 C10 41.5 12 40 14 39.5 L34 39.5 C36 40 38 41.5 37.5 44.5 Z",
  ],
  [
    "body",
    "M14.5 39.5 C15 37.5 16.5 36.5 18 36 L30 36 C31.5 36.5 33 37.5 33.5 39.5 Z",
  ],
];
const BASE_SHADE: Layer = [
  "shade",
  "M30 40.5 L34 40.5 C35.8 41 36.6 42 36.5 43.6 L30 43.6 Z",
];

const SHAPES: Record<PieceSymbol, readonly Layer[]> = {
  p: [
    ...BASE,
    [
      "body",
      "M18 36 C20.5 32 21.3 28 21.3 24 L26.7 24 C26.7 28 27.5 32 30 36 Z",
    ],
    ["shade", "M25.2 25 L26 25 C26.2 29 27 32.5 28.6 35.2 L25.8 35.2 Z"],
    [
      "body",
      "M17.5 24 C17.5 22 19 21.5 20 21.5 L28 21.5 C29 21.5 30.5 22 30.5 24 Z",
    ],
    ["body", circle(24, 15.5, 6.3)],
    [
      "shade",
      "M26.5 10.6 C30.6 13 30.4 18.5 26.2 20.3 C28 17.5 28.2 13.6 26.5 10.6 Z",
    ],
    BASE_SHADE,
  ],
  r: [
    ...BASE,
    [
      "body",
      "M17.5 36 C19 31 19.5 26 19.3 20 L28.7 20 C28.5 26 29 31 30.5 36 Z",
    ],
    ["shade", "M26.2 21 L27.8 21 C27.6 27 28.1 31 29.2 35.2 L26.6 35.2 Z"],
    [
      "body",
      "M14.5 20 L13.5 9 L18.5 9 L18.5 12.5 L21.8 12.5 L21.8 9 L26.2 9 L26.2 12.5 L29.5 12.5 L29.5 9 L34.5 9 L33.5 20 Z",
    ],
    ["shade", "M30.5 10 L33.4 10 L32.6 19.2 L30 19.2 Z"],
    ["line", "M15 16 L33 16", 1.3],
    BASE_SHADE,
  ],
  n: [
    ...BASE,
    [
      "body",
      "M16.5 36 C16.5 31 21 28.5 22.5 24.5 C19.5 26 17.5 27 15.5 29 C13.5 31 10.5 30 9.5 27.5 C8.7 25.5 10 23.5 11.5 21.5 C13 19.5 13.5 15.5 16 12.5 L16.5 6.5 L20.5 9.5 C28 9 34 15 34 24 C34 29 32.5 32.5 31.5 36 Z",
    ],
    [
      "shade",
      "M27.5 12.5 C33.5 17 33.2 27 30 35.2 L27 35.2 C30 28 31 19 27.5 12.5 Z",
    ],
    [
      "line",
      "M21.5 10.5 C26 13 28.5 18 28.5 24 M24.5 15.5 L28 14 M26.6 19.5 L30.5 18.5 M27.3 24 L31.2 24",
      1.3,
    ],
    ["dot", circle(18.3, 16, 1.35)],
    ["line", "M11.8 26.6 L13.2 26", 1.5],
    BASE_SHADE,
  ],
  b: [
    ...BASE,
    [
      "body",
      "M18 36 C20.5 32.5 21.3 30 21.3 27.5 L26.7 27.5 C26.7 30 27.5 32.5 30 36 Z",
    ],
    [
      "body",
      "M17 27.5 C17 25.8 18.2 25 19.5 25 L28.5 25 C29.8 25 31 25.8 31 27.5 Z",
    ],
    [
      "body",
      "M19.5 25 C14.5 19.5 18.5 12.5 24 8.5 C29.5 12.5 33.5 19.5 28.5 25 Z",
    ],
    [
      "shade",
      "M26 11.6 C30.5 15.5 31.5 20.5 28 24.2 L25.5 24.2 C28.5 20 28.3 15.5 26 11.6 Z",
    ],
    ["line", "M28 13.5 L23 19.5", 2],
    ["body", circle(24, 6.3, 2.3)],
    BASE_SHADE,
  ],
  q: [
    ...BASE,
    [
      "body",
      "M17.5 36 C20 31.5 20.5 27 20 23 L28 23 C27.5 27 28 31.5 30.5 36 Z",
    ],
    ["shade", "M25.6 24 L27 24 C26.7 28 27.2 31.5 29.2 35.2 L26.2 35.2 Z"],
    [
      "body",
      "M16.5 23 C16.5 21.3 17.8 20.5 19 20.5 L29 20.5 C30.2 20.5 31.5 21.3 31.5 23 Z",
    ],
    [
      "body",
      "M17.8 20.5 L13 9.5 L18.2 12.8 L20.5 7.5 L24 12 L27.5 7.5 L29.8 12.8 L35 9.5 L30.2 20.5 Z",
    ],
    ["shade", "M30.3 13.7 L33 12 L29.5 19.7 L27 19.7 Z"],
    ["body", circle(24, 6.8, 2.4)],
    BASE_SHADE,
  ],
  k: [
    ...BASE,
    [
      "body",
      "M17 36 C20 31 20.3 26.5 19.8 22.5 L28.2 22.5 C27.7 26.5 28 31 31 36 Z",
    ],
    [
      "shade",
      "M25.8 23.5 L27.2 23.5 C27 27.5 27.4 31.5 29.7 35.2 L26.4 35.2 Z",
    ],
    [
      "body",
      "M16 22.5 C16 20.8 17.3 20 18.5 20 L29.5 20 C30.7 20 32 20.8 32 22.5 Z",
    ],
    ["body", "M18.5 20 L15.5 12 C20 9.7 28 9.7 32.5 12 L29.5 20 Z"],
    ["shade", "M28.3 11.7 L31.3 12.7 L28.8 19.2 L26.8 19.2 Z"],
    [
      "body",
      "M22.5 10.2 L22.5 7.2 L19.3 7.2 L19.3 4.2 L22.5 4.2 L22.5 1.5 L25.5 1.5 L25.5 4.2 L28.7 4.2 L28.7 7.2 L25.5 7.2 L25.5 10.2 Z",
    ],
    BASE_SHADE,
  ],
};

export const PIECE_NAME: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

/** Same piece = same wobble everywhere (seeded by type and color). */
const seedOf = (type: PieceSymbol, color: Color) =>
  11 * type.charCodeAt(0) + (color === "w" ? 0 : 400);

/** Small circles turn to scribble if they wobble much: the tinier, the neater. */
function wobble(d: string): SketchOptions {
  const r = Number(/ a([\d.]+)/.exec(d)?.[1] ?? 0);
  if (!r) return { roughness: 0.45 };
  return { roughness: r < 4.5 ? 0.12 : 0.25, disableMultiStroke: true };
}

export function PieceArt({
  type,
  color,
  className,
}: {
  type: PieceSymbol;
  color: Color;
  className?: string;
}) {
  const tone = TONES[color];
  const first = seedOf(type, color);
  const solid = (d: string, fill: string) =>
    sketch.path(d, { stroke: "none", fill, fillStyle: "solid", roughness: 0 });
  const paths = SHAPES[type].flatMap(([kind, d, width], i) => {
    const pen = { seed: first + i, bowing: 0.7 };
    switch (kind) {
      case "body":
        return [
          ...solid(d, tone.fill),
          ...sketch.path(d, {
            ...pen,
            ...wobble(d),
            stroke: tone.outline,
            strokeWidth: 1.8,
          }),
        ];
      case "shade":
        return solid(d, tone.shade);
      case "line":
        return sketch.path(d, {
          ...pen,
          roughness: 0.4,
          stroke: tone.line,
          strokeWidth: width,
        });
      case "dot":
        return solid(d, tone.line);
    }
  });
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
      overflow="visible"
    >
      <RoughPaths paths={paths} />
    </svg>
  );
}
