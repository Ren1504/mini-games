"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useSound } from "@/components/fx/Sound";
import { AvatarPicker } from "@/components/room/AvatarPicker";
import { ConnectionDot } from "@/components/room/ConnectionDot";
import { IdentityForm } from "@/components/room/IdentityForm";
import {
  generateRoomCode,
  lastMeRaw,
  parseMe,
  type Identity,
} from "@/components/room/identity";
import { LobbyPlayer } from "@/components/room/LobbyPlayer";
import { RoomCodeNote } from "@/components/room/RoomCodeNote";
import {
  Centered,
  Joining,
  JoinHeading,
  Loading,
  Toast,
  type Notice,
} from "@/components/room/RoomScreens";
import { HandLettered } from "@/components/sketch/HandLettered";
import { SketchButton } from "@/components/sketch/SketchButton";
import { useNow } from "@/hooks/useNow";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { cn } from "@/lib/cn";
import { duration, spring } from "@/lib/motion";
import { TURN_SECONDS } from "@/shared/drop/config";
import type {
  DropClientMessage,
  DropGame,
  DropPrivateView,
  DropPublicState,
} from "@/shared/drop/protocol";
import { other, sideToMove, type Side } from "@/shared/drop/rules";
import { SIDE_NAME } from "../ButtonArt";
import { JarBoard } from "../JarBoard";
import {
  dropIdentity,
  useDropRoom,
  type DropRoomApi,
  type DropRoomError,
} from "../useDropRoom";
import { PlayerCard, resultHeadline } from "./parts";

const ROOM_PATH = "/games/doodle-drop/room";

function subscribe(onChange: () => void) {
  window.addEventListener(dropIdentity.event, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(dropIdentity.event, onChange);
    window.removeEventListener("storage", onChange);
  };
}
const noop = () => () => {};

const JOIN_ERROR_TEXT: Partial<Record<DropRoomError["code"], string>> = {
  ROOM_NOT_FOUND: "No room with that code. Check it, or host a new one.",
  ROOM_FULL: "This room already has two players.",
};

/** Root of /games/doodle-drop/room/[code]. */
export function DropRoom({ code }: { code: string }) {
  const router = useRouter();
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const raw = useSyncExternalStore(
    subscribe,
    () => dropIdentity.readRaw(code),
    () => null,
  );
  const identity = useMemo<Identity | null>(
    () => (raw ? dropIdentity.load(code) : null),
    [raw, code],
  );
  const rememberedRaw = useSyncExternalStore(noop, lastMeRaw, () => null);
  const remembered = useMemo(() => parseMe(rememberedRaw), [rememberedRaw]);
  const room = useDropRoom(code, identity);

  // Host picked a code that's taken: quietly try a fresh one.
  useEffect(() => {
    if (room.joinError?.code === "CODE_IN_USE" && identity) {
      const next = generateRoomCode();
      dropIdentity.save(next, { ...identity, token: undefined });
      router.replace(`${ROOM_PATH}/${next}`);
    }
  }, [room.joinError, identity, router]);

  const adoptIdentity = (next: Identity) => {
    dropIdentity.save(code, next);
    window.dispatchEvent(new Event(dropIdentity.event));
  };

  if (!mounted) return <Loading text="Lining up the jars…" />;

  // Invite link opened directly: ask for a name first.
  if (!identity) {
    return (
      <Centered>
        <JoinHeading code={code} />
        <IdentityForm
          mode="join"
          fixedCode={code}
          initial={remembered}
          submitLabel="Join ▶"
          onSubmit={(id) => adoptIdentity(id)}
        />
      </Centered>
    );
  }

  if (room.replaced) {
    return (
      <Centered>
        <HandLettered
          as="h1"
          text="Open in another tab"
          seed="drop-replaced"
          className="font-hand text-5xl"
        />
        <p className="max-w-md text-xl">
          You opened this game somewhere else, so that tab has your seat now.
        </p>
        <SketchButton
          seed="drop-use-this-tab"
          filled
          color="blue"
          onClick={() => window.location.reload()}
        >
          Use this tab instead
        </SketchButton>
      </Centered>
    );
  }

  const joinError = room.joinError;
  if (joinError?.code === "NAME_TAKEN") {
    return (
      <Centered>
        <JoinHeading code={code} />
        <IdentityForm
          key={joinError.at}
          mode={identity.mode}
          fixedCode={code}
          initial={{ name: identity.name, avatar: identity.avatar }}
          error={joinError.message}
          submitLabel="Try again ▶"
          onSubmit={(id) => {
            const next = {
              ...identity,
              ...id,
              mode: identity.mode,
              token: undefined,
            };
            dropIdentity.save(code, next);
            room.retryJoin(next);
          }}
        />
      </Centered>
    );
  }
  if (joinError && JOIN_ERROR_TEXT[joinError.code]) {
    return (
      <Centered>
        <HandLettered
          as="h1"
          text="Can't join"
          seed="drop-cant-join"
          className="font-hand text-5xl"
        />
        <p className="max-w-md text-xl" role="alert">
          {joinError.message === "This room has closed."
            ? "This room has closed: both players left. Host a new room to play again."
            : JOIN_ERROR_TEXT[joinError.code]}
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <SketchButton
            seed="drop-retry-join"
            color="blue"
            onClick={() => room.retryJoin()}
          >
            Try again
          </SketchButton>
          <Link
            href="/games/doodle-drop/play"
            className="min-h-11 py-2 font-hand text-xl underline decoration-wavy underline-offset-4"
          >
            Host or join another room
          </Link>
        </div>
      </Centered>
    );
  }

  if (!room.state || !room.you) return <Joining status={room.status} />;
  return <RoomView room={room} state={room.state} you={room.you} />;
}

type ViewProps = {
  room: DropRoomApi;
  state: DropPublicState;
  you: DropPrivateView;
};

function RoomView({ room, state, you }: ViewProps) {
  const reduced = useReducedMotionSafe();
  const notice = useRoomNotices(state, you.playerId);
  useResultSound(state.result, you.playerId);
  const [nudge, setNudge] = useState<Notice | null>(null);
  const playing = state.phase === "PLAYING" && state.game;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">
        Doodle Drop, room {state.code}:{" "}
        {playing ? "game in progress" : "waiting room"}
      </h1>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <RoomCodeNote code={state.code} roomPath={ROOM_PATH} />
        <div className="flex items-center gap-4">
          <ConnectionDot status={room.status} />
          <LeaveButton
            code={state.code}
            inGame={Boolean(
              playing &&
              (state.game!.purpleId === you.playerId ||
                state.game!.greenId === you.playerId),
            )}
            send={room.send}
          />
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={playing ? `game-${state.game!.number}` : "lobby"}
          initial={
            reduced ? { opacity: 0 } : { opacity: 0, x: 24, rotate: 0.6 }
          }
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24, rotate: -0.6 }}
          transition={reduced ? { duration: duration.reduced } : spring}
        >
          {playing ? (
            <GameView
              room={room}
              state={state}
              you={you}
              game={state.game!}
              onNotYourTurn={() =>
                setNudge({ message: "Wait for your turn", at: Date.now() })
              }
            />
          ) : (
            <Lobby room={room} state={state} you={you} />
          )}
        </motion.div>
      </AnimatePresence>
      <Toast item={room.lastError} role="alert" />
      <Toast item={nudge} role="status" className="bottom-24" />
      <Toast item={notice} role="status" className="bottom-24" />
    </div>
  );
}

/**
 * Gives up your seat for good and goes back to the Doodle Drop page. Mid-game it
 * loses the game, so it asks for a second tap first.
 */
function LeaveButton({
  code,
  inGame,
  send,
}: {
  code: string;
  inGame: boolean;
  send: (m: DropClientMessage) => void;
}) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirm]);
  const leave = () => {
    send({ type: "LEAVE" });
    dropIdentity.forget(code);
    router.push("/games/doodle-drop/play");
  };
  return (
    <SketchButton
      seed="drop-leave"
      color="red"
      filled={confirm}
      onClick={() => {
        if (inGame && !confirm) setConfirm(true);
        else leave();
      }}
    >
      {confirm ? "Leave and lose? Tap again" : "Leave room"}
    </SketchButton>
  );
}

/** "Bob left", "You're the host now". */
function useRoomNotices(state: DropPublicState, youId: string): Notice | null {
  const [prev, setPrev] = useState(state);
  const [notice, setNotice] = useState<Notice | null>(null);
  if (prev !== state) {
    const messages: string[] = [];
    const now = new Set(state.players.map((p) => p.id));
    for (const before of prev.players)
      if (!now.has(before.id) && before.id !== youId)
        messages.push(`${before.name} left`);
    if (prev.hostId && state.hostId && prev.hostId !== state.hostId) {
      const host = state.players.find((p) => p.id === state.hostId);
      if (host)
        messages.push(
          host.id === youId
            ? "You're the host now"
            : `${host.name} is now the host`,
        );
    }
    setPrev(state);
    if (messages.length)
      setNotice({ message: messages.join(" · "), at: state.version });
  }
  return notice;
}

// ── Waiting room ────────────────────────────────────────────────────

const timerLabel = (seconds: number) =>
  seconds === 0 ? "No timer" : `${seconds}s a turn`;

function Lobby({ room, state, you }: ViewProps) {
  const send = room.send;
  const me = state.players.find((p) => p.id === you.playerId);
  const opponent = state.players.find((p) => p.id !== you.playerId);
  const isHost = state.hostId === you.playerId;
  const ready =
    state.players.length === 2 && state.players.every((p) => p.connected);
  const result = state.result;
  const now = useNow(state.players.some((p) => p.awayUntil !== null));
  const headline = result ? resultHeadline(result, you.playerId) : null;
  const score =
    me && opponent && me.wins + opponent.wins > 0
      ? `${me.name} ${me.wins} – ${opponent.wins} ${opponent.name}`
      : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <div className="flex min-w-0 flex-col gap-6">
        {result && headline ? (
          <section
            aria-labelledby="drop-result"
            className="flex flex-col gap-4"
          >
            <HandLettered
              as="h2"
              id="drop-result"
              text={headline.title}
              seed={`drop-result-${result.number}`}
              className="font-hand text-5xl"
            />
            <p className="text-xl">{headline.detail}</p>
            <div className="mx-auto w-full max-w-md">
              <JarBoard
                moves={result.moves}
                mySide={null}
                canDrop={false}
                dropLast={
                  result.outcome === "LINE" || result.outcome === "FULL"
                }
              />
            </div>
          </section>
        ) : (
          <HandLettered
            as="h2"
            text="Waiting room"
            seed="drop-lobby"
            className="font-hand text-5xl"
          />
        )}

        {me && (
          <AvatarPicker
            value={me.avatar}
            taken={opponent ? [opponent.avatar] : []}
            onChange={(avatar) => {
              send({ type: "SET_AVATAR", avatar });
              dropIdentity.saveAvatarPreference(state.code, avatar);
            }}
          />
        )}
      </div>

      <aside className="flex flex-col gap-6">
        <section aria-label="Players" className="flex flex-col gap-2">
          <h2 className="font-hand text-2xl">Players</h2>
          {[me, opponent].map((p) =>
            p ? (
              <LobbyPlayer
                key={p.id}
                player={p}
                isYou={p.id === you.playerId}
                serverNow={now + room.offset}
              />
            ) : (
              <p
                key="waiting"
                className="rounded-md border-2 border-dashed border-[var(--rule-line)] px-3 py-4 font-note text-xl text-sketch"
              >
                Waiting for your opponent… send them the invite link.
              </p>
            ),
          )}
          {score && (
            <p className="font-hand text-2xl" data-score="">
              Score: {score}
            </p>
          )}
          <p className="font-note text-lg text-sketch">
            {result
              ? "Whoever went second goes first next time."
              : "Who goes first is picked at random."}
          </p>
        </section>

        <section
          aria-labelledby="drop-timer-label"
          className="flex flex-col gap-2"
        >
          <h2 id="drop-timer-label" className="font-hand text-2xl">
            Turn timer
          </h2>
          {isHost ? (
            <div
              role="group"
              aria-labelledby="drop-timer-label"
              className="flex flex-wrap gap-2"
            >
              {TURN_SECONDS.map((seconds) => (
                <SketchButton
                  key={seconds}
                  seed={`drop-timer-${seconds}`}
                  color="purple"
                  filled={state.turnSeconds === seconds}
                  aria-pressed={state.turnSeconds === seconds}
                  onClick={() => send({ type: "SET_TIMER", seconds })}
                  className="[&>span]:min-h-10 [&>span]:px-3 [&>span]:text-lg"
                >
                  {timerLabel(seconds)}
                </SketchButton>
              ))}
            </div>
          ) : (
            <p className="text-xl">
              {timerLabel(state.turnSeconds)}
              <span className="text-sketch"> (host picks)</span>
            </p>
          )}
        </section>

        {isHost ? (
          <div className="flex flex-col gap-2">
            <SketchButton
              seed="drop-start"
              color="green"
              filled
              size="lg"
              disabled={!ready}
              onClick={() => send({ type: "START" })}
            >
              {result ? "Play again ▶" : "Start game ▶"}
            </SketchButton>
            {!ready && (
              <p className="font-note text-lg text-sketch">
                {state.players.length < 2
                  ? "You can start once your opponent joins."
                  : "Waiting for your opponent to reconnect…"}
              </p>
            )}
          </div>
        ) : (
          <p className="font-note text-2xl text-sketch">
            Waiting for the host to start…
          </p>
        )}
      </aside>
    </div>
  );
}

// ── Game ────────────────────────────────────────────────────────────

/**
 * Moves shown: the server's, plus mine until it answers. The pending drop
 * remembers the move list (and error) it was made on, so it goes away by
 * itself when either changes.
 */
function useShownMoves(game: DropGame, error: DropRoomError | null) {
  const [pending, setPending] = useState<{
    col: number;
    base: readonly number[];
    error: DropRoomError | null;
  } | null>(null);
  const active =
    pending !== null && pending.base === game.moves && pending.error === error;
  const moves = useMemo(
    () => (active ? [...game.moves, pending.col] : game.moves),
    [active, game.moves, pending],
  );
  const play = (col: number) => setPending({ col, base: game.moves, error });
  return { moves, play };
}

function GameView({
  room,
  state,
  you,
  game,
  onNotYourTurn,
}: ViewProps & { game: DropGame; onNotYourTurn: () => void }) {
  const { moves, play } = useShownMoves(game, room.lastError);
  const mySide: Side | null =
    game.purpleId === you.playerId
      ? "purple"
      : game.greenId === you.playerId
        ? "green"
        : null;
  const turn = sideToMove(game.moves);
  const myTurn = mySide === turn && moves.length === game.moves.length;
  const timed = game.turnEndsAt !== null;
  const now = useNow(timed || state.players.some((p) => p.awayUntil !== null));
  const serverNow = now + room.offset;
  const seconds =
    game.turnEndsAt !== null
      ? Math.max(0, Math.ceil((game.turnEndsAt - serverNow) / 1000))
      : null;
  useDropSounds(moves.length);

  const player = (side: Side) =>
    state.players.find(
      (p) => p.id === (side === "purple" ? game.purpleId : game.greenId),
    );
  const opponentName =
    player(mySide === "purple" ? "green" : "purple")?.name ?? "Opponent";
  const urgent = myTurn && seconds !== null && seconds <= 5;
  const card = (side: Side) => (
    <PlayerCard
      player={player(side)}
      side={side}
      isYou={player(side)?.id === you.playerId}
      seconds={turn === side ? seconds : null}
      toMove={turn === side}
      serverNow={serverNow}
    />
  );

  return (
    // Full width on phones; on big screens as large as fits the window.
    <div className="grid gap-6 lg:grid-cols-[minmax(0,min(44rem,calc((100svh-9rem)*1.04)))_minmax(15rem,1fr)]">
      <div className="mx-auto w-full max-w-[min(44rem,calc((100svh-9rem)*1.04))] lg:max-w-none">
        <JarBoard
          moves={moves}
          mySide={mySide}
          canDrop={myTurn}
          onDrop={(col) => {
            play(col);
            room.send({ type: "DROP", col });
          }}
          onNotYourTurn={onNotYourTurn}
        />
      </div>

      <div className="flex flex-col gap-4">
        {card("purple")}
        {card("green")}
        <p
          aria-live="polite"
          className={cn("font-hand text-3xl", urgent && "text-crayon-red")}
        >
          {myTurn ? "Your turn: pick a jar" : `${opponentName} is thinking…`}
        </p>
        <p className="sr-only" aria-live="polite">
          {game.moves.length > 0 &&
            `${SIDE_NAME[other(turn)]} dropped in jar ${game.moves.at(-1)! + 1}.`}
        </p>
        {mySide && <GiveUp send={room.send} />}
        <p className="font-note text-lg text-sketch">
          Line up four buttons across, up or diagonally.
        </p>
      </div>
    </div>
  );
}

/** Tap twice to confirm. */
function GiveUp({ send }: { send: (m: DropClientMessage) => void }) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = window.setTimeout(() => setConfirm(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirm]);
  return (
    <div>
      <SketchButton
        seed="drop-give-up"
        color="red"
        filled={confirm}
        onClick={() => {
          if (confirm) send({ type: "GIVE_UP" });
          else setConfirm(true);
        }}
      >
        {confirm ? "Sure? Tap again" : "Give up"}
      </SketchButton>
    </div>
  );
}

/** A tick as each button lands (the last one gets the result sound). */
function useDropSounds(drops: number) {
  const { tick } = useSound();
  const heard = useRef(drops);
  useEffect(() => {
    if (drops > heard.current) tick();
    heard.current = drops;
  }, [drops, tick]);
}

/**
 * When a game ends: Victory for the winner, Defeat for the loser, a soft
 * chime for a draw. Results already on screen at load stay quiet.
 */
function useResultSound(result: DropPublicState["result"], youId: string) {
  const { clip, chime } = useSound();
  const heard = useRef(result?.number ?? 0);
  useEffect(() => {
    if (!result || result.number <= heard.current) return;
    heard.current = result.number;
    if (!result.winner) chime();
    else clip(result[result.winner].id === youId ? "victory" : "defeat");
  }, [result, youId, clip, chime]);
}
