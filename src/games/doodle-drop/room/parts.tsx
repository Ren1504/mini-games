"use client";

import { DoodleAvatar } from "@/components/sketch/DoodleAvatar";
import { cn } from "@/lib/cn";
import type {
  DropOutcome,
  DropPlayer,
  DropResult,
} from "@/shared/drop/protocol";
import type { Side } from "@/shared/drop/rules";
import { ButtonIcon, SIDE_NAME } from "../ButtonArt";

const OUTCOME_TEXT: Record<DropOutcome, string> = {
  LINE: "with four in a row",
  FULL: "",
  GAVE_UP: "(opponent gave up)",
  TIMEOUT: "on time",
  ABANDONED: "(opponent left)",
};

/** "You win!" / "Ann wins!" / "It's a draw". */
export function resultHeadline(result: DropResult, youId: string) {
  if (!result.winner) {
    return {
      title: "It's a draw",
      detail: "Every jar is full and nobody lined up four.",
    };
  }
  const winner = result[result.winner];
  const you = winner.id === youId;
  return {
    title: you ? "You win!" : `${winner.name} wins!`,
    detail: `${you ? "You won" : `${winner.name} won`} ${OUTCOME_TEXT[result.outcome]}.`,
  };
}

/** One player beside the board: doodle, button, name, wins and turn timer. */
export function PlayerCard({
  player,
  side,
  isYou,
  seconds,
  toMove,
  serverNow,
}: {
  player: DropPlayer | undefined;
  side: Side;
  isYou: boolean;
  /** Seconds left this turn; null when it isn't theirs or there's no timer. */
  seconds: number | null;
  toMove: boolean;
  serverNow: number;
}) {
  const awaySeconds =
    player?.awayUntil != null
      ? Math.max(0, Math.ceil((player.awayUntil - serverNow) / 1000))
      : null;
  const wins = player?.wins ?? 0;
  return (
    <div
      className={cn(
        "flex min-h-16 items-center gap-3 rounded-md px-2 py-1.5",
        toMove && "bg-[var(--color-highlighter)]/30",
      )}
    >
      {player && (
        <DoodleAvatar
          avatar={player.avatar}
          size={44}
          crown={player.isHost}
          faded={!player.connected}
        />
      )}
      <ButtonIcon side={side} className="size-8 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-hand text-2xl leading-tight">
          {player?.name ?? "…"}
          {isYou && <span className="text-sketch"> (you)</span>}
          <span className="sr-only">, {SIDE_NAME[side]}</span>
        </span>
        {awaySeconds !== null ? (
          <span className="font-note text-lg text-crayon-orange">
            reconnecting… {awaySeconds}s
          </span>
        ) : (
          <span className="font-note text-lg text-sketch">
            {wins} {wins === 1 ? "win" : "wins"}
          </span>
        )}
      </div>
      {seconds !== null && (
        <span
          role="timer"
          aria-label={`${seconds} seconds left`}
          className={cn(
            "font-code text-3xl font-bold tabular-nums",
            seconds <= 5 && "text-crayon-red",
          )}
        >
          {seconds}
        </span>
      )}
    </div>
  );
}
