"use client";

export { PlayerBoard, type PlayerMark } from "@/components/room/PlayerBoard";
export { TimerRing } from "@/components/room/TimerRing";
import { motion } from "motion/react";
import { useState } from "react";
import { DoodleAvatar } from "@/components/sketch/DoodleAvatar";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { cn } from "@/lib/cn";
import { duration, strokeEase } from "@/lib/motion";
import type { PublicState } from "@/shared/protocol";

// ── Shared notebook page of hints ───────────────────────────────────

/** Hints written on a notebook page, in the order given, one line each. */
export function HintsNotebook({
  state,
  activeId,
  activeTyping,
}: {
  state: PublicState;
  activeId?: string | null;
  activeTyping?: boolean;
}) {
  const reduced = useReducedMotionSafe();
  const hints = state.round?.hints ?? [];
  // How many hints existed when this page appeared (e.g. after a phase change).
  const [seenOnMount] = useState(hints.length);
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const active = activeId ? byId.get(activeId) : null;
  return (
    <section
      aria-labelledby="hints-heading"
      className="torn-paper relative min-h-72 px-5 py-6 sm:px-8"
    >
      <h2 id="hints-heading" className="mb-3 font-note text-3xl font-bold">
        Hints so far
      </h2>
      {hints.length === 0 && !active && (
        <p className="text-xl text-sketch">No hints yet.</p>
      )}
      <ol className="flex flex-col">
        {hints.map((h, i) => {
          const p = byId.get(h.playerId);
          return (
            <motion.li
              key={`${h.playerId}-${i}`}
              className="flex min-h-[3.25rem] items-center gap-4 border-b border-[var(--rule-line)]"
              // Only hints added while you watch write themselves in;
              // ones already on the page when it appears show at once.
              initial={
                i < seenOnMount
                  ? false
                  : reduced
                    ? { opacity: 0 }
                    : { opacity: 0, clipPath: "inset(0 100% 0 0)" }
              }
              animate={{ opacity: 1, clipPath: "inset(0 0% 0 0)" }}
              transition={{
                duration: reduced ? duration.reduced : duration.strokeLong,
                ease: strokeEase,
              }}
            >
              {p && <DoodleAvatar avatar={p.avatar} size={40} />}
              <span className="w-28 shrink-0 truncate text-xl text-sketch sm:w-36">
                {p?.name ?? "?"}
              </span>
              <span
                className={cn(
                  "font-hand text-3xl sm:text-4xl",
                  h.text === null && "text-sketch",
                )}
              >
                {h.text ?? "(no hint)"}
              </span>
            </motion.li>
          );
        })}
        {active && (
          <li
            className="flex min-h-[3.25rem] items-center gap-4 border-b border-[var(--rule-line)]"
            aria-live="polite"
          >
            <DoodleAvatar avatar={active.avatar} size={40} />
            <span className="w-28 shrink-0 truncate text-xl text-sketch sm:w-36">
              {active.name}
            </span>
            <span className="font-note text-3xl text-sketch">
              {activeTyping ? (
                <>
                  writing
                  <motion.span
                    aria-hidden="true"
                    animate={reduced ? undefined : { opacity: [0.2, 1, 0.2] }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                  >
                    …
                  </motion.span>
                </>
              ) : (
                "thinking…"
              )}
            </span>
          </li>
        )}
      </ol>
    </section>
  );
}

/** Small "who's who" lookup used by several panels. */
export const playerMap = (state: PublicState) =>
  new Map(state.players.map((p) => [p.id, p]));
