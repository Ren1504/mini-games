"use client";

import { motion } from "motion/react";
import { DoodleAvatar } from "@/components/sketch/DoodleAvatar";
import { DoodleIcon } from "@/components/sketch/DoodleIcon";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { cn } from "@/lib/cn";
import { crayon, ink } from "@/lib/palette";
import type { PublicPlayer } from "@/shared/protocol";

// ── Players ─────────────────────────────────────────────────────────

export type PlayerMark = "active" | "done" | "skipped" | null;

/** "reconnecting…" while inside the grace period, "left" after it. */
const presence = (p: PublicPlayer) =>
  p.left ? "left" : p.connected ? null : "reconnecting";

/** One compact row: small doodle, name, and a short status tag. */
function PlayerRow({
  player,
  isYou,
  mark,
  typing,
  doneText,
}: {
  player: PublicPlayer;
  isYou: boolean;
  mark: PlayerMark;
  typing: boolean;
  doneText: string;
}) {
  const reduced = useReducedMotionSafe();
  const away = presence(player);
  const tag =
    away === "left"
      ? "left"
      : away === "reconnecting"
        ? "reconnecting…"
        : mark === "active"
          ? typing
            ? "writing…"
            : "their turn"
          : null;
  return (
    <li
      className={cn(
        "flex min-h-11 items-center gap-2 border-b border-[var(--rule-line)] py-1",
        mark === "active" && !away && "text-crayon-red",
      )}
    >
      <DoodleAvatar
        avatar={player.avatar}
        size={30}
        crown={player.isHost}
        faded={Boolean(away)}
      />
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-lg leading-tight",
          away === "left" && "text-sketch line-through",
        )}
      >
        {player.name}
        {isYou && <span className="text-sketch"> (you)</span>}
      </span>
      <span className="sr-only">
        {player.isHost ? "Host. " : ""}
        {mark === "done"
          ? `${doneText} `
          : mark === "skipped"
            ? "No hint. "
            : ""}
      </span>
      {tag ? (
        <motion.span
          className={cn(
            "shrink-0 font-note text-lg",
            away === "reconnecting"
              ? "text-crayon-orange"
              : away
                ? "text-sketch"
                : "",
          )}
          animate={
            away === "reconnecting" && !reduced
              ? { opacity: [0.4, 1, 0.4] }
              : undefined
          }
          transition={{ duration: 1.4, repeat: Infinity }}
        >
          {tag}
        </motion.span>
      ) : (
        mark &&
        mark !== "active" && (
          <DoodleIcon
            name={mark === "skipped" ? "close" : "check"}
            size={20}
            color={mark === "skipped" ? ink.sketch : crayon.green}
            strokeWidth={2.6}
          />
        )
      )}
    </li>
  );
}

/** Narrow list of players beside the game. */
export function PlayerBoard({
  state,
  youId,
  marks = {},
  doneText = "Gave a hint.",
  typing = false,
}: {
  state: {
    players: readonly PublicPlayer[];
    maxPlayers: number;
  };
  youId: string;
  marks?: Record<string, PlayerMark>;
  /** Screen-reader text for a "done" check mark. */
  doneText?: string;
  /** The active player is typing (Imposter's hints). */
  typing?: boolean;
}) {
  const here = state.players.filter((p) => !p.left).length;
  return (
    <section aria-labelledby="players-heading" className="flex flex-col gap-1">
      <h2 id="players-heading" className="font-hand text-2xl">
        Players{" "}
        <span className="text-sketch">
          {here}/{state.maxPlayers}
        </span>
      </h2>
      <ul aria-live="polite" className="flex flex-col">
        {state.players.map((p) => (
          <PlayerRow
            key={p.id}
            player={p}
            isYou={p.id === youId}
            mark={marks[p.id] ?? null}
            typing={typing}
            doneText={doneText}
          />
        ))}
      </ul>
    </section>
  );
}
