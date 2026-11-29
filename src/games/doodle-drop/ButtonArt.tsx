import { crayon } from "@/lib/palette";
import type { Side } from "@/shared/drop/rules";

/** Fixed pencil and thread colors, readable on both crayon fills. */
const PENCIL = "#2b2b2b";
const THREAD = "#fffdf7";

export const SIDE_NAME: Record<Side, string> = {
  purple: "Purple",
  green: "Green",
};

/**
 * A sewing button. The sides differ by shape as well as color: purple is
 * round with a cross stitch, green is scalloped with two straight stitches.
 */
export function ButtonArt({
  side,
  x = 0,
  y = 0,
  ghost = false,
  last = false,
}: {
  side: Side;
  x?: number;
  y?: number;
  ghost?: boolean;
  last?: boolean;
}) {
  const purple = side === "purple";
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${((x * 7 + y * 3) % 40) - 20})`}
      opacity={ghost ? 0.35 : 1}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {purple ? (
        <path
          d="M-1 -38 C21 -39 38 -22 38 -1 C39 21 21 38 0 38 C-22 39 -38 21 -38 0 C-39 -21 -21 -38 -1 -38 Z"
          fill={crayon.purple}
          stroke={PENCIL}
          strokeWidth={3}
        />
      ) : (
        <path d={SCALLOP} fill={crayon.green} stroke={PENCIL} strokeWidth={3} />
      )}
      <ellipse
        rx={26}
        ry={25.5}
        fill="none"
        stroke={last ? THREAD : PENCIL}
        strokeOpacity={last ? 1 : 0.45}
        strokeWidth={last ? 4 : 2}
        strokeDasharray={last ? "7 6" : undefined}
      />
      {HOLES.map(([hx, hy]) => (
        <circle key={`${hx}${hy}`} cx={hx} cy={hy} r={4.5} fill={PENCIL} />
      ))}
      <path
        d={purple ? "M-8 -8 L8 8 M8 -8 L-8 8" : "M-8 -8 L-8 8 M8 -8 L8 8"}
        stroke={THREAD}
        strokeWidth={4}
      />
    </g>
  );
}

const HOLES = [
  [-9, -9],
  [9, -9],
  [-9, 9],
  [9, 9],
] as const;

/** Ten soft bumps around a circle. */
const SCALLOP = (() => {
  const n = 10;
  const at = (i: number, r: number) => {
    const a = (i / n) * Math.PI * 2;
    return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  };
  let d = `M${at(0, 34)}`;
  for (let i = 0; i < n; i++) d += ` Q${at(i + 0.5, 44)} ${at(i + 1, 34)}`;
  return `${d} Z`;
})();

/** One button on its own (player cards, legends). */
export function ButtonIcon({
  side,
  className,
}: {
  side: Side;
  className?: string;
}) {
  return (
    <svg viewBox="-42 -42 84 84" className={className} aria-hidden="true">
      <ButtonArt side={side} />
    </svg>
  );
}
