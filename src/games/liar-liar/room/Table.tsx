"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Annotate } from "@/components/sketch/Annotate";
import { AVATAR_NAMES, DoodleAvatar } from "@/components/sketch/DoodleAvatar";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { cn } from "@/lib/cn";
import { duration, spring } from "@/lib/motion";
import { crayon } from "@/lib/palette";
import type { LiarPlayer } from "@/shared/liar/protocol";

export type Seat = {
  player: LiarPlayer;
  /** undefined: not shown yet; null: no answer. */
  answer: string | null | undefined;
  isYou: boolean;
  /** Small note under the name: "tied", "2 votes", "liar!". */
  note?: string;
  /** Circled in red (your vote, or the liar on the result). */
  circled?: boolean;
};

/**
 * Everyone sat around a table: answers in speech bubbles above each
 * doodle, names underneath, and whatever matters now (the question) in
 * the middle. You sit at the bottom, like looking across a real table.
 * During voting each seat is a radio button.
 */
export function Table({
  seats,
  center,
  vote,
}: {
  seats: Seat[];
  /** Middle of the table; gets `crowded` to size its text. */
  center: (crowded: boolean) => ReactNode;
  vote?: {
    chosenId: string | null;
    locked: boolean;
    onPick: (id: string) => void;
  };
}) {
  const reduced = useReducedMotionSafe();
  // Start from you (bottom) and go clockwise.
  const me = Math.max(
    0,
    seats.findIndex((s) => s.isYou),
  );
  const ordered = [...seats.slice(me), ...seats.slice(0, me)];
  const n = ordered.length;
  // 7+ seats: a taller table and smaller doodles, so neighbours don't overlap.
  const crowded = n > 6;

  const body = ordered.map((seat, i) => {
    const angle = Math.PI / 2 + (i / n) * Math.PI * 2;
    const x = 50 + Math.cos(angle) * 38;
    // Keep in step with the table and question boxes below.
    const y = (crowded ? 53 : 55) + Math.sin(angle) * (crowded ? 39 : 34);
    const p = seat.player;
    const away = p.left || !p.connected;
    const canPick = vote && !seat.isYou && !p.left;
    const inner = (
      <>
        {seat.answer !== undefined && (
          <motion.span
            className={cn(
              "absolute bottom-full left-1/2 mb-1 w-max -translate-x-1/2 rounded-xl border-2 border-graphite bg-card px-2 py-1 text-center font-hand leading-tight break-words",
              crowded
                ? "line-clamp-2 max-w-[min(7.5rem,21vw)] text-sm sm:text-base"
                : "line-clamp-3 max-w-[min(9rem,24vw)] text-base sm:text-xl",
              seat.answer === null && "text-sketch",
            )}
            data-answer={p.name}
            title={seat.answer ?? undefined}
            initial={
              reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4, y: 8 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={
              reduced
                ? { duration: duration.reduced }
                : { ...spring, delay: i * 0.08 }
            }
          >
            {seat.answer ?? "(no answer)"}
          </motion.span>
        )}
        <Annotate
          type="circle"
          show={Boolean(seat.circled)}
          color={crayon.red}
          padding={4}
          strokeWidth={3}
          durationMs={450}
        >
          <DoodleAvatar
            avatar={p.avatar}
            faded={away}
            className={crowded ? "size-9 sm:size-12" : "size-12 sm:size-16"}
          />
        </Annotate>
        <span className="absolute top-full left-1/2 flex w-max max-w-[min(8rem,22vw)] -translate-x-1/2 flex-col items-center leading-tight">
          <span
            className={cn(
              "max-w-full truncate",
              crowded ? "text-xs sm:text-base" : "text-sm sm:text-lg",
              p.left && "text-sketch line-through",
            )}
          >
            {p.name}
            {seat.isYou && <span className="text-sketch"> (you)</span>}
          </span>
          {seat.note && (
            <span className="font-note text-sm text-crayon-red sm:text-base">
              {seat.note}
            </span>
          )}
        </span>
      </>
    );
    const style = { left: `${x}%`, top: `${y}%` };
    const cls =
      "absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center";
    return canPick ? (
      <button
        key={p.id}
        type="button"
        role="radio"
        aria-checked={vote.chosenId === p.id}
        aria-label={`${p.name} (${AVATAR_NAMES[p.avatar]}), answered ${seat.answer ?? "nothing"}`}
        disabled={vote.locked}
        onClick={() => vote.onPick(p.id)}
        className={cn(cls, "rounded-full disabled:cursor-default")}
        style={style}
      >
        {inner}
      </button>
    ) : (
      <div
        key={p.id}
        className={cls}
        style={style}
        role={vote ? undefined : "listitem"}
        aria-label={
          vote
            ? undefined
            : `${p.name}${seat.isYou ? " (you)" : ""}: ${
                seat.answer === undefined
                  ? "answer hidden"
                  : (seat.answer ?? "no answer")
              }${seat.note ? `, ${seat.note}` : ""}`
        }
      >
        {inner}
      </div>
    );
  });

  return (
    <div
      className={cn(
        "relative mx-auto w-full max-w-3xl",
        crowded
          ? "aspect-[3/5] sm:aspect-[4/3]"
          : "aspect-[3/4] sm:aspect-[16/10]",
      )}
    >
      {/* The table: the same centre as the ring of seats (50%, 55% or
          53%), but small enough that every doodle and name sits outside it. */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-x-[28%] rounded-[50%] border-[3px] border-graphite bg-[var(--color-crayon-orange)]/15 sm:inset-x-[25%]",
          crowded ? "top-[28%] bottom-[22%]" : "top-[34%] bottom-[24%]",
        )}
      />
      {/* The question: a box inside the oval, centred on it. */}
      <div
        className={cn(
          "absolute inset-x-[33%] flex flex-col items-center justify-center gap-1 overflow-hidden text-center sm:inset-x-[31%]",
          crowded ? "top-[35%] bottom-[29%]" : "top-[40%] bottom-[30%]",
        )}
      >
        {center(crowded)}
      </div>
      <div
        role={vote ? "radiogroup" : "list"}
        aria-label={vote ? "Vote for the liar" : "Everyone's answers"}
      >
        {body}
      </div>
    </div>
  );
}
