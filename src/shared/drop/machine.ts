/**
 * Doodle Drop room: the pure state machine (no I/O, no timers, no
 * randomness of its own), built exactly like the chess one:
 *
 *   JOIN / INTENT / DISCONNECT / TICK  →  reduce()  →  new state + effects
 */
import type { AvatarId } from "../config";
import { AVATARS } from "../config";
import { nameKey } from "../protocol";
import {
  DEFAULT_TURN_SECONDS,
  DROP_PLAYERS,
  DROP_TIMINGS,
  type TurnSeconds,
} from "./config";
import type {
  DropClientMessage,
  DropErrorCode,
  DropOutcome,
  DropPrivateView,
  DropPublicState,
} from "./protocol";
import { canDrop, gameEnd, other, sideToMove, type Side } from "./rules";

// ── State ───────────────────────────────────────────────────────────

export type Seat = {
  id: string;
  /** Secret: proves the seat on reconnect. Never broadcast. */
  token: string;
  name: string;
  avatar: AvatarId;
  joinedAt: number;
  connected: boolean;
  disconnectedAt: number | null;
};

export type GameRecord = {
  number: number;
  purpleId: string;
  greenId: string;
  moves: number[];
  turnSeconds: TurnSeconds;
  turnStartedAt: number;
};

type ResultSide = { id: string; name: string };

export type ResultRecord = {
  number: number;
  outcome: DropOutcome;
  winner: Side | null;
  purple: ResultSide;
  green: ResultSide;
  moves: number[];
};

export type DropRoomState = {
  code: string;
  version: number;
  hosted: boolean;
  hostId: string | null;
  phase: "LOBBY" | "PLAYING";
  turnSeconds: TurnSeconds;
  players: Seat[];
  /** Seat id → games won. Starts over when a new opponent sits down. */
  wins: Record<string, number>;
  game: GameRecord | null;
  result: ResultRecord | null;
  gamesPlayed: number;
  emptySince: number | null;
};

// ── Events, effects, context ────────────────────────────────────────

type JoinMessage = Extract<DropClientMessage, { type: "JOIN" }>;
export type DropIntent = Exclude<DropClientMessage, { type: "JOIN" | "PING" }>;

export type DropEvent =
  | {
      type: "JOIN";
      connId: string;
      message: JoinMessage;
      /** Fresh ids the adapter generates (crypto) in case a new seat is made. */
      newSeatId: string;
      newToken: string;
    }
  | { type: "INTENT"; connId: string; seatId: string; message: DropIntent }
  /** The seat's last connection closed. */
  | { type: "DISCONNECT"; seatId: string }
  /** An alarm fired: process every deadline that is due. */
  | { type: "TICK" };

export type DropEffect =
  | { type: "BIND"; connId: string; seatId: string }
  | { type: "REPLACE_OTHERS"; connId: string; seatId: string }
  | { type: "ERROR"; connId: string; code: DropErrorCode; message: string }
  | { type: "CLEANUP" };

export type DropContext = {
  now: number;
  /** Uniform [0, 1). Injected so tests are deterministic. */
  random: () => number;
};

export type DropReduceResult = {
  state: DropRoomState;
  effects: DropEffect[];
};

// ── Helpers ─────────────────────────────────────────────────────────

export function initialDropState(code: string): DropRoomState {
  return {
    code,
    version: 0,
    hosted: false,
    hostId: null,
    phase: "LOBBY",
    turnSeconds: DEFAULT_TURN_SECONDS,
    players: [],
    wins: {},
    game: null,
    result: null,
    gamesPlayed: 0,
    emptySince: null,
  };
}

const seat = (s: DropRoomState, id: string | null | undefined) =>
  id ? s.players.find((p) => p.id === id) : undefined;

/** Still in the room: connected, or dropped less than the grace period ago. */
const present = (p: Seat, now: number) =>
  p.connected ||
  (p.disconnectedAt !== null &&
    now - p.disconnectedAt < DROP_TIMINGS.RECONNECT_GRACE_MS);

/** Host passes to the other player if the host is gone. */
function ensureHost(s: DropRoomState, now: number) {
  const host = seat(s, s.hostId);
  if (host && present(host, now)) return;
  const next = s.players
    .filter((p) => p.connected)
    .sort((a, b) => a.joinedAt - b.joinedAt)[0];
  if (next) s.hostId = next.id;
  else if (!host) s.hostId = null;
}

const sideOf = (game: GameRecord, seatId: string): Side | null =>
  game.purpleId === seatId
    ? "purple"
    : game.greenId === seatId
      ? "green"
      : null;

/** Server time when the player to move runs out of time (null: no timer). */
export function turnDeadline(game: GameRecord): number | null {
  return game.turnSeconds > 0
    ? game.turnStartedAt + game.turnSeconds * 1000
    : null;
}

const resultSide = (s: DropRoomState, id: string): ResultSide => ({
  id,
  name: seat(s, id)?.name ?? "?",
});

/** Ends the game in progress and goes back to the waiting room. */
function finish(s: DropRoomState, outcome: DropOutcome, winner: Side | null) {
  const game = s.game;
  if (!game) return;
  s.result = {
    number: game.number,
    outcome,
    winner,
    purple: resultSide(s, game.purpleId),
    green: resultSide(s, game.greenId),
    moves: game.moves,
  };
  if (winner) {
    const id = winner === "purple" ? game.purpleId : game.greenId;
    s.wins[id] = (s.wins[id] ?? 0) + 1;
  }
  s.phase = "LOBBY";
  s.game = null;
}

/** Ran out of time: the player to move loses. */
const timeOut = (s: DropRoomState, game: GameRecord) =>
  finish(s, "TIMEOUT", other(sideToMove(game.moves)));

/**
 * Grace period over. Mid-game, a player who didn't come back loses (if
 * both are gone, whoever dropped first). In the waiting room the seat is
 * just freed.
 */
function releaseExpiredSeats(s: DropRoomState, now: number) {
  const game = s.game;
  if (s.phase === "PLAYING" && game) {
    const gone = s.players
      .filter((p) => sideOf(game, p.id) && !present(p, now))
      .sort((a, b) => (a.disconnectedAt ?? 0) - (b.disconnectedAt ?? 0))[0];
    if (gone) finish(s, "ABANDONED", other(sideOf(game, gone.id)!));
  }
  if (s.phase === "LOBBY") s.players = s.players.filter((p) => present(p, now));
}

function startGame(
  s: DropRoomState,
  ctx: { now: number; random: () => number },
) {
  const [a, b] = s.players;
  // First game: random. After that, whoever dropped second goes first.
  const lastFirst = s.result?.purple.id;
  const aFirst =
    lastFirst === a.id ? false : lastFirst === b.id ? true : ctx.random() < 0.5;
  s.game = {
    number: s.gamesPlayed + 1,
    purpleId: aFirst ? a.id : b.id,
    greenId: aFirst ? b.id : a.id,
    moves: [],
    turnSeconds: s.turnSeconds,
    turnStartedAt: ctx.now,
  };
  s.gamesPlayed += 1;
  s.phase = "PLAYING";
  s.result = null;
}

// ── Reducer ─────────────────────────────────────────────────────────

export function reduceDrop(
  prev: DropRoomState,
  event: DropEvent,
  ctx: DropContext,
): DropReduceResult {
  const s = structuredClone(prev);
  const effects: DropEffect[] = [];
  const fail = (
    connId: string,
    code: DropErrorCode,
    message: string,
  ): DropReduceResult => ({
    state: prev,
    effects: [{ type: "ERROR", connId, code, message }],
  });

  switch (event.type) {
    case "JOIN": {
      const { message, connId } = event;

      // Reclaim a seat with its token (refresh, reconnect, second tab).
      const owned = message.token
        ? s.players.find((p) => p.token === message.token)
        : undefined;
      if (owned) {
        owned.connected = true;
        owned.disconnectedAt = null;
        s.emptySince = null;
        effects.push(
          { type: "BIND", connId, seatId: owned.id },
          { type: "REPLACE_OTHERS", connId, seatId: owned.id },
        );
        break;
      }

      // A token that matches no seat means this browser was in the room
      // before. If the room has closed since, it stays closed: the code
      // can't be brought back to life, not even by its old host.
      if (message.token && !s.hosted) {
        return fail(connId, "ROOM_NOT_FOUND", "This room has closed.");
      }

      if (message.mode === "host") {
        const occupied = s.hosted && s.players.some((p) => present(p, ctx.now));
        if (occupied) {
          return fail(
            connId,
            "CODE_IN_USE",
            "That room code is already in use. Try another.",
          );
        }
        Object.assign(s, initialDropState(s.code), {
          hosted: true,
          version: s.version,
        });
      } else {
        if (!s.hosted)
          return fail(connId, "ROOM_NOT_FOUND", "No room with that code.");
        releaseExpiredSeats(s, ctx.now);
        if (s.players.length >= DROP_PLAYERS) {
          return fail(
            connId,
            "ROOM_FULL",
            s.phase === "PLAYING"
              ? "A game is being played in this room."
              : "This room already has two players.",
          );
        }
        if (s.players.some((p) => nameKey(p.name) === nameKey(message.name))) {
          return fail(connId, "NAME_TAKEN", "Your opponent has that name.");
        }
      }

      const taken = new Set(s.players.map((p) => p.avatar));
      const free = AVATARS.filter((a) => !taken.has(a));
      const avatar: AvatarId =
        message.avatar && !taken.has(message.avatar)
          ? message.avatar
          : free[Math.floor(ctx.random() * free.length)];

      const player: Seat = {
        id: event.newSeatId,
        token: event.newToken,
        name: message.name,
        avatar,
        joinedAt: ctx.now,
        connected: true,
        disconnectedAt: null,
      };
      s.players.push(player);
      s.wins = {};
      s.emptySince = null;
      if (message.mode === "host") s.hostId = player.id;
      effects.push({ type: "BIND", connId, seatId: player.id });
      break;
    }

    case "INTENT": {
      const { connId, seatId, message } = event;
      const me = seat(s, seatId);
      if (!me) return fail(connId, "NOT_SEATED", "Join the room first.");
      const isHost = s.hostId === seatId;
      const game = s.game;
      const mySide = game ? sideOf(game, seatId) : null;

      switch (message.type) {
        case "SET_AVATAR": {
          if (s.phase !== "LOBBY")
            return fail(connId, "WRONG_PHASE", "Change doodles between games.");
          if (
            s.players.some((p) => p.id !== me.id && p.avatar === message.avatar)
          )
            return fail(
              connId,
              "AVATAR_TAKEN",
              "Your opponent has that doodle.",
            );
          me.avatar = message.avatar;
          break;
        }

        case "SET_TIMER": {
          if (!isHost)
            return fail(connId, "NOT_HOST", "Only the host sets the timer.");
          if (s.phase !== "LOBBY")
            return fail(connId, "WRONG_PHASE", "The game has already started.");
          s.turnSeconds = message.seconds;
          break;
        }

        case "START": {
          if (!isHost)
            return fail(connId, "NOT_HOST", "Only the host can start.");
          if (s.phase !== "LOBBY")
            return fail(connId, "WRONG_PHASE", "The game has already started.");
          if (
            s.players.length < DROP_PLAYERS ||
            s.players.some((p) => !p.connected)
          ) {
            return fail(
              connId,
              "NOT_ENOUGH_PLAYERS",
              "Wait for your opponent to join.",
            );
          }
          startGame(s, ctx);
          break;
        }

        case "DROP": {
          if (!game || s.phase !== "PLAYING")
            return fail(connId, "WRONG_PHASE", "No game in progress.");
          if (!mySide || mySide !== sideToMove(game.moves))
            return fail(connId, "NOT_YOUR_TURN", "It's not your turn.");
          // Out of time already (the alarm may lag a little).
          const deadline = turnDeadline(game);
          if (deadline !== null && ctx.now >= deadline) {
            timeOut(s, game);
            break;
          }
          if (!canDrop(game.moves, message.col))
            return fail(connId, "COLUMN_FULL", "That jar is full.");
          game.moves.push(message.col);
          game.turnStartedAt = ctx.now;
          const end = gameEnd(game.moves);
          if (end) finish(s, end, end === "LINE" ? mySide : null);
          break;
        }

        case "LEAVE": {
          // Leaving mid-game loses it, like walking away from the board.
          if (game && mySide) finish(s, "ABANDONED", other(mySide));
          s.players = s.players.filter((p) => p.id !== me.id);
          break;
        }

        case "GIVE_UP": {
          if (!game || !mySide)
            return fail(connId, "WRONG_PHASE", "No game in progress.");
          finish(s, "GAVE_UP", other(mySide));
          break;
        }
      }
      break;
    }

    case "DISCONNECT": {
      const me = seat(s, event.seatId);
      if (!me || !me.connected) return { state: prev, effects: [] };
      me.connected = false;
      me.disconnectedAt = ctx.now;
      if (!s.players.some((p) => p.connected)) s.emptySince = ctx.now;
      break;
    }

    case "TICK": {
      const now = ctx.now;
      if (
        s.emptySince !== null &&
        now - s.emptySince >= DROP_TIMINGS.EMPTY_ROOM_TTL_MS
      ) {
        return {
          state: { ...initialDropState(s.code), version: s.version + 1 },
          effects: [{ type: "CLEANUP" }],
        };
      }
      const game = s.game;
      const deadline = game ? turnDeadline(game) : null;
      if (game && deadline !== null && now >= deadline) timeOut(s, game);
      break;
    }
  }

  // Idempotent housekeeping after every event.
  releaseExpiredSeats(s, ctx.now);
  ensureHost(s, ctx.now);

  // Everyone has gone (left, or away past the reconnect window): the room
  // stops existing, so its code can't be joined any more.
  if (s.hosted && s.players.length === 0) {
    return {
      state: { ...initialDropState(s.code), version: prev.version + 1 },
      effects: [...effects, { type: "CLEANUP" }],
    };
  }

  const changed =
    JSON.stringify({ ...s, version: 0 }) !==
    JSON.stringify({ ...prev, version: 0 });
  return {
    state: changed ? { ...s, version: prev.version + 1 } : prev,
    effects,
  };
}

// ── Scheduling ──────────────────────────────────────────────────────

/** Earliest moment the room must wake up (for the Durable Object alarm). */
export function dropNextWakeAt(s: DropRoomState, now: number): number | null {
  const times: number[] = [];
  const deadline = s.game ? turnDeadline(s.game) : null;
  if (deadline !== null) times.push(deadline);
  for (const p of s.players) {
    if (!p.connected && p.disconnectedAt !== null) {
      const expiry = p.disconnectedAt + DROP_TIMINGS.RECONNECT_GRACE_MS;
      if (expiry > now) times.push(expiry);
    }
  }
  if (s.emptySince !== null)
    times.push(s.emptySince + DROP_TIMINGS.EMPTY_ROOM_TTL_MS);
  // A time already in the past simply fires the alarm right away.
  return times.length ? Math.min(...times) : null;
}

// ── Views ───────────────────────────────────────────────────────────

/** Everything except tokens: the game has no other secrets. */
export function toDropPublicState(s: DropRoomState): DropPublicState {
  return {
    code: s.code,
    version: s.version,
    phase: s.phase,
    hostId: s.hostId,
    turnSeconds: s.turnSeconds,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      connected: p.connected,
      awayUntil:
        !p.connected && p.disconnectedAt !== null
          ? p.disconnectedAt + DROP_TIMINGS.RECONNECT_GRACE_MS
          : null,
      isHost: p.id === s.hostId,
      wins: s.wins[p.id] ?? 0,
    })),
    game: s.game
      ? {
          number: s.game.number,
          purpleId: s.game.purpleId,
          greenId: s.game.greenId,
          moves: s.game.moves,
          turnEndsAt: turnDeadline(s.game),
        }
      : null,
    result: s.result,
  };
}

export function toDropPrivateView(
  s: DropRoomState,
  seatId: string,
): DropPrivateView | null {
  const me = seat(s, seatId);
  return me ? { playerId: me.id, token: me.token } : null;
}
