"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useSound } from "@/components/fx/Sound";
import { TornEdge } from "@/components/paper/TornEdge";
import { AvatarPicker } from "@/components/room/AvatarPicker";
import { DoodleAvatar } from "@/components/sketch/DoodleAvatar";
import { DoodleIcon } from "@/components/sketch/DoodleIcon";
import { HandLettered } from "@/components/sketch/HandLettered";
import { SketchBox } from "@/components/sketch/SketchBox";
import { SketchButton } from "@/components/sketch/SketchButton";
import { TallyMarks } from "@/games/imposter/room/panels";
import { DoodleConfetti, SneakOff } from "@/games/imposter/room/ResultEffects";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { cn } from "@/lib/cn";
import { duration, spring } from "@/lib/motion";
import { crayon } from "@/lib/palette";
import { LIMITS } from "@/shared/config";
import { ANSWER_MAX_CHARS } from "@/shared/liar/config";
import {
  answerSchema,
  type LiarClientMessage,
  type LiarPrivateView,
  type LiarPublicState,
} from "@/shared/liar/protocol";
import { liarIdentity } from "../useLiarRoom";
import { Table, type Seat } from "./Table";

type PanelProps = {
  state: LiarPublicState;
  you: LiarPrivateView;
  send: (m: LiarClientMessage) => void;
  serverNow: () => number;
  /** Milliseconds left in this phase (null when untimed). */
  remaining: number | null;
};

const Title = ({ children }: { children: string }) => (
  <HandLettered
    as="h2"
    text={children}
    seed={`liar-title-${children}`}
    className="font-hand text-4xl sm:text-5xl"
  />
);

const players = (state: LiarPublicState) =>
  new Map(state.players.map((p) => [p.id, p]));

/** The question on a sticky note. */
function QuestionNote({
  label,
  children,
  className,
}: {
  label: string;
  children: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "sticky-note flex flex-col gap-1 px-5 py-4 text-[#2b2b2b]",
        className,
      )}
    >
      <span className="font-note text-lg opacity-70">{label}</span>
      <span className="font-hand text-2xl leading-tight sm:text-3xl">
        {children}
      </span>
    </div>
  );
}

// ── LOBBY ───────────────────────────────────────────────────────────

export function LobbyPanel({ state, you, send }: PanelProps) {
  const isHost = state.hostId === you.playerId;
  const connected = state.players.filter((p) => p.connected).length;
  const need = Math.max(0, LIMITS.MIN_PLAYERS - connected);
  const host = players(state).get(state.hostId ?? "");
  const last = state.result;
  const me = state.players.find((p) => p.id === you.playerId);

  return (
    <div className="flex flex-col gap-6">
      <Title>Waiting room</Title>
      {me && (
        <AvatarPicker
          value={me.avatar}
          taken={state.players
            .filter((p) => p.id !== you.playerId)
            .map((p) => p.avatar)}
          onChange={(avatar) => {
            send({ type: "SET_AVATAR", avatar });
            liarIdentity.saveAvatarPreference(state.code, avatar);
          }}
        />
      )}
      {last && (
        <p className="font-note text-2xl text-sketch">
          Last round:{" "}
          <strong className="font-hand text-graphite">{last.question}</strong>{" "}
          (the liar got{" "}
          <strong className="font-hand text-graphite">
            {last.imposterQuestion}
          </strong>
          )
        </p>
      )}
      <p className="text-xl">
        Share the room code or invite link. You need at least{" "}
        {LIMITS.MIN_PLAYERS} players.
      </p>
      {isHost ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <span id="liar-max" className="font-hand text-2xl">
              Max players
            </span>
            <div
              role="group"
              aria-labelledby="liar-max"
              className="flex items-center gap-3"
            >
              <button
                type="button"
                aria-label="Fewer players"
                disabled={
                  state.maxPlayers <=
                  Math.max(LIMITS.MIN_PLAYERS, state.players.length)
                }
                onClick={() =>
                  send({
                    type: "SET_MAX_PLAYERS",
                    maxPlayers: state.maxPlayers - 1,
                  })
                }
                className="grid size-11 place-items-center font-hand text-3xl disabled:opacity-30"
              >
                −
              </button>
              <output className="w-10 text-center font-hand text-3xl">
                {state.maxPlayers}
              </output>
              <button
                type="button"
                aria-label="More players"
                disabled={state.maxPlayers >= LIMITS.MAX_PLAYERS}
                onClick={() =>
                  send({
                    type: "SET_MAX_PLAYERS",
                    maxPlayers: state.maxPlayers + 1,
                  })
                }
                className="grid size-11 place-items-center font-hand text-3xl disabled:opacity-30"
              >
                +
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <SketchButton
              seed="liar-start"
              filled
              color="green"
              size="lg"
              disabled={need > 0}
              onClick={() => send({ type: "START" })}
            >
              START ▶
            </SketchButton>
            {need > 0 && (
              <span className="font-note text-2xl text-sketch">
                Need {need} more player{need === 1 ? "" : "s"}…
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="font-note text-2xl text-sketch" aria-live="polite">
          Waiting for {host?.name ?? "the host"} to start…
        </p>
      )}
    </div>
  );
}

// ── ANSWER ──────────────────────────────────────────────────────────

export function AnswerPanel({ state, you, send }: PanelProps) {
  const round = state.round!;
  const done = round.answered.includes(you.playerId);
  const here = round.playerIds.filter(
    (id) => !players(state).get(id)?.left,
  ).length;

  return (
    <div className="flex flex-col gap-5">
      <Title>Answer your question</Title>
      <p className="text-xl">
        One of you got a different question, and nobody knows who. Not even
        them.
      </p>
      {you.question && (
        <QuestionNote label="Your question" className="max-w-xl">
          {you.question}
        </QuestionNote>
      )}
      {done ? (
        <p className="flex items-center gap-2 font-hand text-2xl" role="status">
          <DoodleIcon
            name="check"
            size={28}
            color={crayon.green}
            strokeWidth={3}
          />
          {you.myAnswer ? (
            <>
              Locked in: <strong>{you.myAnswer}</strong>
            </>
          ) : (
            "Skipped."
          )}
        </p>
      ) : (
        <AnswerInput send={send} />
      )}
      <p className="font-note text-2xl" aria-live="polite">
        Answered: {round.answered.length}/{here}
      </p>
    </div>
  );
}

function AnswerInput({ send }: { send: (m: LiarClientMessage) => void }) {
  const id = useId();
  const [text, setText] = useState("");
  const check = answerSchema.safeParse(text);
  const chars = [...text.trim()].length;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (check.success) send({ type: "ANSWER", text: check.data });
  };
  return (
    <form onSubmit={submit} className="flex max-w-xl flex-col gap-2">
      <label htmlFor={`${id}-answer`} className="font-hand text-2xl">
        Your answer
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <SketchBox
          seed="liar-answer"
          data-text-field
          strokeWidth={2.4}
          className="min-w-0 flex-1 px-4"
        >
          <input
            id={`${id}-answer`}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={ANSWER_MAX_CHARS + 20}
            autoComplete="off"
            aria-describedby={`${id}-help`}
            className="w-full bg-transparent py-3 font-hand text-2xl text-graphite outline-none"
          />
        </SketchBox>
        <SketchButton
          seed="liar-done"
          type="submit"
          filled
          color="yellow"
          disabled={!check.success}
        >
          Done ▶
        </SketchButton>
      </div>
      <p
        id={`${id}-help`}
        className={cn(
          "text-lg",
          !check.success ? "text-crayon-red" : "text-sketch",
        )}
      >
        {!check.success
          ? check.error.issues[0]?.message
          : `${chars}/${ANSWER_MAX_CHARS}. Leave it empty and press Done to skip.`}
      </p>
    </form>
  );
}

// ── REVEAL / DISCUSSION / VOTING: the table ─────────────────────────

/** Ticks while a later time (server clock) hasn't come yet. */
function useUnlocked(at: number | null, serverNow: () => number) {
  const [, force] = useState(0);
  const locked = at !== null && serverNow() < at;
  useEffect(() => {
    if (!locked) return;
    const t = window.setInterval(() => force((n) => n + 1), 250);
    return () => window.clearInterval(t);
  }, [locked]);
  return {
    locked,
    seconds:
      at === null ? 0 : Math.max(0, Math.ceil((at - serverNow()) / 1000)),
  };
}

export function TablePanel({
  state,
  you,
  send,
  serverNow,
  remaining,
}: PanelProps) {
  const round = state.round!;
  const byId = players(state);
  const phase = state.phase;
  const answers = round.answers ?? {};
  const tiedNames = round.tiedIds
    .map((id) => byId.get(id)?.name)
    .filter(Boolean)
    .join(" and ");
  const skip = useUnlocked(round.skipUnlocksAt, serverNow);

  const seats: Seat[] = round.playerIds.flatMap((id) => {
    const p = byId.get(id);
    if (!p) return [];
    return [
      {
        player: p,
        answer: answers[id],
        isYou: id === you.playerId,
        note:
          round.tieBreak && phase === "DISCUSSION" && round.tiedIds.includes(id)
            ? "tied"
            : p.left
              ? "left"
              : undefined,
        circled: phase === "VOTING" && you.myVoteTargetId === id,
      },
    ];
  });

  const center = (crowded: boolean) =>
    round.question === null ? (
      <>
        <span aria-hidden="true" className="font-hand text-6xl sm:text-7xl">
          ?
        </span>
        <span className="font-note text-lg sm:text-2xl" aria-live="polite">
          The question appears in{" "}
          {Math.max(0, Math.ceil((remaining ?? 0) / 1000))}s
        </span>
      </>
    ) : (
      <>
        <span className="font-note text-sm text-sketch sm:text-xl">
          The question was
        </span>
        <span
          className={cn(
            "font-hand leading-tight",
            crowded ? "text-base sm:text-2xl" : "text-xl sm:text-3xl",
          )}
        >
          {round.question}
        </span>
      </>
    );

  const title =
    phase === "REVEAL"
      ? "Everyone's answers"
      : phase === "DISCUSSION"
        ? round.tieBreak
          ? "It's a tie!"
          : "Defend your answer!"
        : round.tieBreak
          ? "Vote again!"
          : "Who's the liar?";

  return (
    <div className="flex flex-col gap-4">
      <Title>{title}</Title>
      {phase === "REVEAL" && (
        <p className="text-xl">
          Read everyone&apos;s answers. The real question is coming up…
        </p>
      )}
      {phase !== "REVEAL" && you.isImposter !== null && <RoleNote you={you} />}
      {round.tieBreak && phase === "DISCUSSION" && (
        <p className="text-xl" role="status">
          {tiedNames} tied for the most votes. One more chat, then vote again:
          anyone can be picked.
        </p>
      )}

      <Table
        seats={seats}
        center={center}
        vote={
          phase === "VOTING"
            ? {
                chosenId: you.myVoteTargetId,
                locked: you.myVoteLocked,
                onPick: (targetId) => send({ type: "CAST_VOTE", targetId }),
              }
            : undefined
        }
      />

      {phase === "DISCUSSION" && (
        <div className="flex flex-wrap items-center gap-4">
          <SketchButton
            seed="liar-skip"
            color="purple"
            filled={you.mySkip}
            disabled={skip.locked}
            aria-pressed={you.mySkip}
            onClick={() => send({ type: "TOGGLE_SKIP" })}
          >
            {skip.locked
              ? `Skip unlocks in ${skip.seconds}s`
              : you.mySkip
                ? "✓ Ready to vote"
                : "Skip to voting"}
          </SketchButton>
          <span className="font-note text-2xl" aria-live="polite">
            Skip votes: {round.skipCount}/{round.eligibleCount}
          </span>
        </div>
      )}
      {phase === "VOTING" && (
        <div className="flex flex-wrap items-center gap-4">
          {you.myVoteLocked ? (
            <span className="flex items-center gap-2 font-hand text-2xl">
              <DoodleIcon
                name="check"
                size={28}
                color={crayon.green}
                strokeWidth={3}
              />
              Vote locked!
            </span>
          ) : (
            <SketchButton
              seed="liar-lock"
              filled
              color="red"
              disabled={!you.myVoteTargetId}
              onClick={() => send({ type: "LOCK_VOTE" })}
            >
              Lock vote
            </SketchButton>
          )}
          <span className="font-note text-2xl" aria-live="polite">
            Locked: {round.lockedCount}/{round.eligibleCount}
          </span>
          {!you.myVoteLocked && (
            <span className="font-note text-xl text-sketch">
              Tap someone at the table to pick them.
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** Now the question is out, everyone learns which side they're on. */
function RoleNote({ you }: { you: LiarPrivateView }) {
  if (you.isImposter) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-1 rounded-md border-[3px] border-crayon-red px-4 py-3"
      >
        <span className="font-hand text-3xl text-crayon-red">
          You&apos;re the liar!
        </span>
        <span className="text-lg">
          Your question was <strong>&ldquo;{you.question}&rdquo;</strong>.
          Defend your answer as if you got the real one.
        </span>
      </div>
    );
  }
  return (
    <p className="font-note text-xl text-sketch">
      You got the real question. Whose answer doesn&apos;t fit?
    </p>
  );
}

/**
 * A soft chime as the question is revealed (only with sound on). Lives in
 * the room, not a panel: each phase mounts a fresh panel.
 */
export function useQuestionChime(question: string | null) {
  const { chime } = useSound();
  const heard = useRef(question);
  useEffect(() => {
    if (question && !heard.current) chime();
    heard.current = question;
  }, [question, chime]);
}

// ── RESULT ──────────────────────────────────────────────────────────

const OUTCOME_TEXT = {
  CAUGHT: {
    stamp: "CAUGHT!",
    line: "Everyone else wins!",
    color: crayon.green,
  },
  ESCAPED: { stamp: "GOT AWAY!", line: "The liar wins!", color: crayon.red },
  IMPOSTER_FLED: {
    stamp: "FLED!",
    line: "The liar left the room.",
    color: crayon.orange,
  },
  TOO_FEW_PLAYERS: {
    stamp: "PAUSED",
    line: "Too many players left, so the round ended.",
    color: crayon.orange,
  },
} as const;

export function ResultPanel({ state, you, send }: PanelProps) {
  const reduced = useReducedMotionSafe();
  const result = state.result!;
  const byId = players(state);
  const liar = byId.get(result.imposterId);
  const isHost = state.hostId === you.playerId;
  const host = byId.get(state.hostId ?? "");
  const outcome = OUTCOME_TEXT[result.outcome];
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setRevealed(true), reduced ? 300 : 1500);
    return () => window.clearTimeout(t);
  }, [reduced]);

  // Same sounds as Imposter, for everyone (the liar too).
  const { clip } = useSound();
  useEffect(() => {
    if (!revealed) return;
    if (result.outcome === "CAUGHT") clip("caught");
    else if (result.outcome === "ESCAPED") clip("escaped");
  }, [revealed, result.outcome, clip]);

  // Everyone dealt in, most votes first. Voting is anonymous: counts only.
  const counted = (state.round?.playerIds ?? Object.keys(result.answers))
    .map((id) => ({ id, votes: result.tally[id] ?? 0 }))
    .sort((a, b) => b.votes - a.votes);

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <AnimatePresence mode="wait">
        {!revealed ? (
          <motion.p
            key="drumroll"
            className="py-16 font-hand text-4xl sm:text-5xl"
            initial={{ opacity: 0 }}
            animate={
              reduced ? { opacity: 1 } : { opacity: 1, rotate: [-1, 1, -1] }
            }
            exit={{ opacity: 0 }}
            transition={
              reduced
                ? { duration: duration.reduced }
                : { rotate: { duration: 0.3, repeat: Infinity } }
            }
          >
            And the liar was…
          </motion.p>
        ) : (
          <motion.div
            key="reveal"
            className="flex w-full flex-col items-center gap-4"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduced ? { duration: duration.reduced } : spring}
          >
            <div className="relative">
              {result.outcome === "CAUGHT" && (
                <DoodleConfetti seed={result.imposterId} />
              )}
              <TornEdge
                seed="liar-reveal-paper"
                paperClassName="relative px-12 pt-12 pb-6 sm:px-16"
              >
                <div className="flex flex-col items-center gap-2">
                  {liar && (
                    <SneakOff active={result.outcome === "ESCAPED"}>
                      <DoodleAvatar
                        avatar={liar.avatar}
                        size={100}
                        label={liar.name}
                      />
                    </SneakOff>
                  )}
                  <span className="font-hand text-3xl">
                    {liar?.name ?? "Someone"}
                  </span>
                  <span className="font-note text-xl text-sketch">
                    was the liar
                  </span>
                </div>
              </TornEdge>
              <motion.span
                aria-hidden="true"
                className="absolute -top-3 -right-6 z-10 rotate-12 border-4 bg-card/70 px-2 font-hand text-2xl whitespace-nowrap sm:-right-10 sm:text-3xl"
                style={{ color: outcome.color, borderColor: outcome.color }}
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 2.2 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={
                  reduced
                    ? { duration: duration.reduced }
                    : { ...spring, delay: 0.3 }
                }
              >
                {outcome.stamp}
              </motion.span>
            </div>
            <p className="font-hand text-3xl" role="status">
              {outcome.line}
            </p>
            {result.tieBreak && (
              <p className="font-note text-xl text-sketch">
                Decided after a tie-break.
              </p>
            )}
            <div className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
              <QuestionNote label="Everyone got" className="text-left">
                {result.question}
              </QuestionNote>
              <QuestionNote
                label="The liar got"
                className="text-left [&>span:last-child]:text-[#b8341b]"
              >
                {result.imposterQuestion}
              </QuestionNote>
            </div>

            <section
              aria-labelledby="liar-votes-heading"
              className="w-full max-w-xl text-left"
            >
              <h3
                id="liar-votes-heading"
                className="font-note text-2xl font-bold"
              >
                Votes
              </h3>
              <ul className="mt-2 flex flex-col">
                {counted.map(({ id, votes }) => {
                  const p = byId.get(id);
                  if (!p) return null;
                  const isLiar = id === result.imposterId;
                  const answer = result.answers[id] ?? null;
                  return (
                    <li
                      key={id}
                      className="flex min-h-14 items-center gap-3 border-b border-[var(--rule-line)] py-1 text-lg"
                    >
                      <DoodleAvatar avatar={p.avatar} size={34} />
                      <span
                        className={cn(
                          "w-24 shrink-0 truncate sm:w-28",
                          isLiar && "font-bold text-crayon-red",
                        )}
                      >
                        {p.name}
                        {id === you.playerId && (
                          <span className="text-sketch"> (you)</span>
                        )}
                        {isLiar && <span className="sr-only">, the liar</span>}
                      </span>
                      <span
                        className={cn(
                          "min-w-0 flex-1 font-hand text-2xl leading-tight break-words",
                          answer === null && "text-xl text-sketch",
                          isLiar && "text-crayon-red",
                        )}
                      >
                        {answer ?? "(no answer)"}
                      </span>
                      <TallyMarks count={votes} seed={id} />
                      <span className="sr-only">
                        {votes} vote{votes === 1 ? "" : "s"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 font-note text-lg text-sketch">
                Votes are secret: nobody sees who voted for whom.
              </p>
            </section>

            {isHost ? (
              <SketchButton
                seed="liar-play-again"
                filled
                color="green"
                size="lg"
                onClick={() => send({ type: "PLAY_AGAIN" })}
              >
                Play again ▶
              </SketchButton>
            ) : (
              <p className="font-note text-2xl text-sketch">
                Waiting for {host?.name ?? "the host"} to play again…
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
