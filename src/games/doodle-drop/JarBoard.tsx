"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { cn } from "@/lib/cn";
import { duration } from "@/lib/motion";
import { crayon, ink } from "@/lib/palette";
import { COLS, ROWS } from "@/shared/drop/config";
import { pieces, winningCells, type Side } from "@/shared/drop/rules";
import { ButtonArt } from "./ButtonArt";

/*
 * Seven pencil-drawn jars on a shelf, in one SVG. Each jar is 100 units
 * wide; a button takes 86 of height, so six fill a jar up to its neck.
 */
const CELL_W = 100;
const CELL_H = 86;
/** Space above the jars where the button about to drop hovers. */
const TOP = 104;
const FLOOR = TOP + ROWS * CELL_H + 16;
const WIDTH = COLS * CELL_W;
const HEIGHT = FLOOR + 34;

const cx = (col: number) => col * CELL_W + CELL_W / 2;
const cy = (row: number) => FLOOR - 14 - CELL_H / 2 - row * CELL_H;

/** A jar with a slight hand-drawn lean that differs per column. */
function Jar({ col, active }: { col: number; active: boolean }) {
  const x = col * CELL_W;
  const w = [1, -2, 2, -1, 1.5, -1.5, 2][col];
  const l = x + 5;
  const r = x + CELL_W - 5;
  const body = `M${l + 9} ${TOP - 4} C${l + 8 + w} ${TOP + 8} ${l} ${TOP + 8} ${l} ${TOP + 26} L${l + w * 0.6} ${FLOOR - 24} Q${l} ${FLOOR} ${l + 24} ${FLOOR + w * 0.5} L${r - 24} ${FLOOR} Q${r} ${FLOOR} ${r - w * 0.6} ${FLOOR - 24} L${r} ${TOP + 26} C${r} ${TOP + 8} ${r - 8 + w} ${TOP + 8} ${r - 9} ${TOP - 4}`;
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path
        d={body}
        fill={active ? "var(--color-highlighter)" : ink.card}
        fillOpacity={active ? 0.4 : 0.75}
        stroke={ink.graphite}
        strokeWidth={3}
      />
      {/* The open rim. */}
      <ellipse
        cx={cx(col)}
        cy={TOP - 6 + w * 0.4}
        rx={37}
        ry={6}
        fill="none"
        stroke={ink.graphite}
        strokeWidth={3}
      />
      {/* Measuring marks, like a kitchen jar. */}
      {Array.from({ length: ROWS - 1 }, (_, i) => (
        <path
          key={i}
          d={`M${l + 2} ${cy(i) - CELL_H / 2} h${i % 2 ? 7 : 11}`}
          stroke={ink.sketch}
          strokeWidth={2}
        />
      ))}
      {/* Glass shine. */}
      <path
        d={`M${r - 9} ${TOP + 40} q${2 + w} 60 -1 118`}
        fill="none"
        stroke={ink.sketch}
        strokeOpacity={0.5}
        strokeWidth={3}
      />
    </g>
  );
}

type Props = {
  moves: readonly number[];
  /** Your side, or null when you're just looking (a finished game). */
  mySide: Side | null;
  canDrop: boolean;
  onDrop?: (col: number) => void;
  /** Tapped a jar on the opponent's turn. */
  onNotYourTurn?: () => void;
  /** Finished game: let the last button fall in as the board appears. */
  dropLast?: boolean;
};

export function JarBoard({
  moves,
  mySide,
  canDrop,
  onDrop,
  onNotYourTurn,
  dropLast = false,
}: Props) {
  const reduced = useReducedMotionSafe();
  const titleId = useId();
  const [hover, setHover] = useState<number | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const interactive = Boolean(onDrop);
  const all = pieces(moves);
  const last = all.at(-1);
  const won = winningCells(moves);
  const stacks = Array.from({ length: COLS }, (_, col) =>
    all.filter((p) => p.col === col),
  );
  const open =
    hover !== null && canDrop && stacks[hover].length < ROWS ? hover : null;

  const onKey = (e: KeyboardEvent, col: number) => {
    const next =
      e.key === "ArrowLeft"
        ? Math.max(0, col - 1)
        : e.key === "ArrowRight"
          ? Math.min(COLS - 1, col + 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? COLS - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    buttons.current[next]?.focus();
  };

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block w-full"
        role={interactive ? undefined : "img"}
        aria-hidden={interactive ? true : undefined}
        aria-labelledby={interactive ? undefined : titleId}
      >
        {!interactive && <title id={titleId}>The final board</title>}
        {/* The shelf. */}
        <path
          d={`M2 ${FLOOR + 5} Q${WIDTH / 2} ${FLOOR + 1} ${WIDTH - 2} ${FLOOR + 5} L${WIDTH - 4} ${FLOOR + 27} Q${WIDTH / 2} ${FLOOR + 31} 5 ${FLOOR + 26} Z`}
          fill={crayon.orange}
          fillOpacity={0.45}
          stroke={ink.graphite}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        {stacks.map((_, col) => (
          <Jar key={col} col={col} active={open === col} />
        ))}

        {/* Where the button would come from, and where it would land. */}
        {open !== null && mySide && (
          <>
            <ButtonArt side={mySide} x={cx(open)} y={50} />
            <ButtonArt
              side={mySide}
              x={cx(open)}
              y={cy(stacks[open].length)}
              ghost
            />
          </>
        )}

        {/* Buttons already there when the board appears don't fall again. */}
        <AnimatePresence initial={false}>
          {all.map((p, i) => {
            const isLast = p === last;
            const y = cy(p.row);
            return (
              <motion.g
                key={i}
                data-piece={`${p.side}-${p.col}-${p.row}`}
                initial={reduced ? { opacity: 0 } : { y: 50 - y }}
                animate={reduced ? { opacity: 1 } : { y: 0 }}
                transition={
                  reduced
                    ? { duration: duration.reduced }
                    : { type: "spring", stiffness: 260, damping: 24, mass: 1 }
                }
              >
                {isLast && dropLast && !reduced ? (
                  <FallIn from={50 - y}>
                    <ButtonArt side={p.side} x={cx(p.col)} y={y} last />
                  </FallIn>
                ) : (
                  <ButtonArt side={p.side} x={cx(p.col)} y={y} last={isLast} />
                )}
              </motion.g>
            );
          })}
        </AnimatePresence>

        {/* The winning buttons, circled in red crayon. */}
        {won.map((c, i) => (
          <motion.ellipse
            key={`${c.col}-${c.row}`}
            data-won=""
            cx={cx(c.col)}
            cy={cy(c.row)}
            rx={44}
            ry={42}
            fill="none"
            stroke={crayon.red}
            strokeWidth={6}
            strokeLinecap="round"
            transform={`rotate(${i % 2 ? -14 : 10} ${cx(c.col)} ${cy(c.row)})`}
            initial={reduced ? { opacity: 0 } : { pathLength: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { pathLength: 1, opacity: 1 }}
            transition={
              reduced
                ? { duration: duration.reduced }
                : { duration: duration.stroke, delay: 0.5 + i * 0.12 }
            }
          />
        ))}
      </svg>

      {interactive && (
        <div
          role="group"
          aria-label="Jars"
          className="absolute inset-0 grid grid-cols-7"
          onPointerLeave={() => setHover(null)}
        >
          {stacks.map((stack, col) => {
            const full = stack.length >= ROWS;
            const contents = stack.length
              ? `bottom to top: ${stack.map((p) => p.side).join(", ")}`
              : "empty";
            return (
              <button
                key={col}
                ref={(el) => {
                  buttons.current[col] = el;
                }}
                type="button"
                aria-label={`Jar ${col + 1}, ${contents}${full ? ", full" : ""}`}
                aria-disabled={full || !canDrop}
                className={cn(
                  "h-full w-full touch-manipulation rounded-md",
                  canDrop && !full ? "cursor-pointer" : "cursor-default",
                )}
                onPointerEnter={(e) => {
                  // A finger has no hover: don't leave a ghost behind.
                  if (e.pointerType !== "touch") setHover(col);
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(":focus-visible")) setHover(col);
                }}
                onBlur={() => setHover(null)}
                onKeyDown={(e) => onKey(e, col)}
                onClick={() => {
                  if (!canDrop) onNotYourTurn?.();
                  else if (!full) onDrop?.(col);
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/** AnimatePresence skips entrances on first render; this one plays anyway. */
function FallIn({
  from,
  children,
}: {
  from: number;
  children: React.ReactNode;
}) {
  return (
    <motion.g
      animate={{ y: [from, 0] }}
      transition={{ duration: 0.45, ease: "easeIn" }}
    >
      {children}
    </motion.g>
  );
}
