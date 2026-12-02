/**
 * Liar Liar: the game rules as a pure reducer, built like Imposter's
 * game-machine.ts:
 *
 *   reduce(state, event, ctx) → { state, effects }
 *
 * A round: ANSWER (everyone answers their question; the imposter's is
 * different, and nobody knows who that is) → REVEAL (answers only) →
 * DISCUSSION (the real question is shown; now the imposter knows) →
 * VOTING → RESULT. A tie at the top of the vote gets one more, shorter
 * discussion and a revote; a second tie lets the imposter escape.
 *
 * Shared code: relative imports only.
 */
import { AVATARS, LIMITS, TIMINGS, type AvatarId } from "../config";
import type { Player } from "../model";
import { nameKey, normalizeName } from "../protocol";
import { LIAR_TIMINGS } from "./config";
import type { LiarOutcome, LiarRoomState, QuestionPair } from "./model";
import type {
  LiarClientMessage,
  LiarErrorCode,
  LiarPrivateView,
  LiarPublicState,
} from "./protocol";

// ── Events, effects, context ────────────────────────────────────────

type JoinMessage = Extract<LiarClientMessage, { type: "JOIN" }>;
export type LiarIntent = Exclude<LiarClientMessage, { type: "JOIN" | "PING" }>;

export type LiarEvent =
  | {
      type: "JOIN";
      connId: string;
      message: JoinMessage;
      newSeatId: string;
      newToken: string;
    }
  | { type: "INTENT"; connId: string; seatId: string; message: LiarIntent }
  | { type: "DISCONNECT"; seatId: string }
  | { type: "TICK" };

export type LiarEffect =
  | { type: "BIND"; connId: string; seatId: string }
  | { type: "REPLACE_OTHERS"; connId: string; seatId: string }
  | { type: "ERROR"; connId: string; code: LiarErrorCode; message: string }
  | { type: "CLEANUP" };

export type LiarContext = {
  now: number;
  random: () => number;
  questions: readonly QuestionPair[];
};

export type LiarReduceResult = { state: LiarRoomState; effects: LiarEffect[] };

// ── Helpers ─────────────────────────────────────────────────────────

export function initialLiarState(code: string): LiarRoomState {
  return {
    code,
    hosted: false,
    hostId: null,
    maxPlayers: LIMITS.MAX_PLAYERS,
    phase: "LOBBY",
    phaseEndsAt: null,
    players: [],
    round: null,
    lastResult: null,
    roundsPlayed: 0,
    usedIds: [],
    emptySince: null,
    version: 0,
  };
}

const isRoundPhase = (s: LiarRoomState) =>
  s.phase !== "LOBBY" && s.phase !== "RESULT";

const seat = (s: LiarRoomState, id: string | null | undefined) =>
  id ? s.players.find((p) => p.id === id) : undefined;

const present = (p: Player, now: number) =>
  !p.left &&
  (p.connected ||
    (p.disconnectedAt !== null &&
      now - p.disconnectedAt < TIMINGS.RECONNECT_GRACE_MS));

const inRound = (s: LiarRoomState, id: string) =>
  Boolean(s.round?.playerIds.includes(id));

/** Connected players dealt in: who answers, skips and votes. */
const eligible = (s: LiarRoomState) =>
  s.players.filter((p) => p.connected && !p.left && inRound(s, p.id));

function ensureHost(s: LiarRoomState, now: number) {
  const host = seat(s, s.hostId);
  if (host && present(host, now)) return;
  const next = s.players
    .filter((p) => p.connected)
    .sort((a, b) => a.joinedAt - b.joinedAt)[0];
  if (next) s.hostId = next.id;
  else if (!host) s.hostId = null;
}

function pickPair(s: LiarRoomState, ctx: LiarContext): QuestionPair {
  let pool = ctx.questions.filter((q) => !s.usedIds.includes(q.id));
  if (pool.length === 0) {
    s.usedIds = [];
    pool = [...ctx.questions];
  }
  const pair = pool[Math.floor(ctx.random() * pool.length)];
  s.usedIds.push(pair.id);
  return pair;
}

const tallyOf = (votes: Record<string, string>) => {
  const tally: Record<string, number> = {};
  for (const target of Object.values(votes))
    tally[target] = (tally[target] ?? 0) + 1;
  return tally;
};

/** Everyone with the most votes (empty when nobody voted). */
export function topVoted(votes: Record<string, string>): string[] {
  const tally = tallyOf(votes);
  const max = Math.max(0, ...Object.values(tally));
  return max === 0 ? [] : Object.keys(tally).filter((id) => tally[id] === max);
}

function finishRound(s: LiarRoomState, outcome: LiarOutcome) {
  const round = s.round;
  if (!round) return;
  s.lastResult = {
    outcome,
    imposterId: round.imposterId,
    pair: round.pair,
    answers: { ...round.answers },
    tally: tallyOf(round.votes),
    tieBreak: round.tieBreak,
  };
  s.phase = "RESULT";
  s.phaseEndsAt = null;
}

function startDiscussion(s: LiarRoomState, now: number) {
  if (!s.round) return;
  s.phase = "DISCUSSION";
  s.phaseEndsAt =
    now +
    (s.round.tieBreak ? LIAR_TIMINGS.TIEBREAK_MS : LIAR_TIMINGS.DISCUSSION_MS);
  s.round.discussionStartedAt = now;
  s.round.skips = [];
}

function startVoting(s: LiarRoomState, now: number) {
  if (!s.round) return;
  s.phase = "VOTING";
  s.phaseEndsAt = now + LIAR_TIMINGS.VOTE_MS;
  s.round.votes = {};
  s.round.locked = [];
}

function startReveal(s: LiarRoomState, now: number) {
  const round = s.round;
  if (!round) return;
  // Whoever didn't press Done in time has no answer.
  for (const id of round.playerIds)
    if (!(id in round.answers)) round.answers[id] = null;
  s.phase = "REVEAL";
  s.phaseEndsAt = now + LIAR_TIMINGS.REVEAL_MS;
}

/** The vote is in: caught, escaped, or (the first time) a tie-break. */
function countVotes(s: LiarRoomState, now: number) {
  const round = s.round;
  if (!round) return;
  const top = topVoted(round.votes);
  if (top.length === 1) {
    finishRound(s, top[0] === round.imposterId ? "CAUGHT" : "ESCAPED");
  } else if (top.length > 1 && !round.tieBreak) {
    round.tieBreak = true;
    round.tiedIds = top;
    startDiscussion(s, now);
  } else {
    finishRound(s, "ESCAPED");
  }
}

/** Phases that end once everyone still here has acted. */
function maybeEndEarly(s: LiarRoomState, now: number) {
  const round = s.round;
  const here = eligible(s);
  if (!round || here.length === 0) return;
  if (s.phase === "ANSWER" && here.every((p) => p.id in round.answers))
    startReveal(s, now);
  else if (
    s.phase === "DISCUSSION" &&
    here.every((p) => round.skips.includes(p.id))
  )
    startVoting(s, now);
  else if (
    s.phase === "VOTING" &&
    here.every((p) => round.locked.includes(p.id))
  )
    countVotes(s, now);
}

function checkPresence(s: LiarRoomState, now: number) {
  if (!isRoundPhase(s) || !s.round) return;
  const imposter = seat(s, s.round.imposterId);
  if (!imposter || !present(imposter, now)) {
    finishRound(s, "IMPOSTER_FLED");
    return;
  }
  const stillHere = s.round.playerIds.filter((id) => {
    const p = seat(s, id);
    return p && present(p, now);
  });
  if (stillHere.length < LIMITS.MIN_PLAYERS) finishRound(s, "TOO_FEW_PLAYERS");
}

function releaseExpiredSeats(s: LiarRoomState, now: number) {
  if (s.phase === "LOBBY") {
    s.players = s.players.filter((p) => present(p, now));
    return;
  }
  for (const p of s.players) {
    if (p.left || present(p, now)) continue;
    p.left = true;
    if (s.round) delete s.round.votes[p.id];
  }
}

const skipUnlockMs = (tieBreak: boolean) =>
  tieBreak ? LIAR_TIMINGS.TIEBREAK_SKIP_UNLOCK_MS : LIAR_TIMINGS.SKIP_UNLOCK_MS;

// ── Reducer ─────────────────────────────────────────────────────────

export function reduceLiar(
  prev: LiarRoomState,
  event: LiarEvent,
  ctx: LiarContext,
): LiarReduceResult {
  const s = structuredClone(prev);
  const effects: LiarEffect[] = [];
  const fail = (
    connId: string,
    code: LiarErrorCode,
    message: string,
  ): LiarReduceResult => ({
    state: prev,
    effects: [{ type: "ERROR", connId, code, message }],
  });

  switch (event.type) {
    case "JOIN": {
      const { message, connId } = event;
      const owned = message.token
        ? s.players.find((p) => p.token === message.token)
        : undefined;
      if (owned?.left) {
        return fail(
          connId,
          "IN_PROGRESS",
          "You were away too long, so you left this round. Join again when it ends.",
        );
      }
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
      // A token for a room that has closed since: it stays closed.
      if (message.token && !s.hosted)
        return fail(connId, "ROOM_NOT_FOUND", "This room has closed.");

      if (message.mode === "host") {
        if (s.hosted && s.players.some((p) => present(p, ctx.now))) {
          return fail(
            connId,
            "CODE_IN_USE",
            "That room code is already in use. Try another.",
          );
        }
        Object.assign(s, initialLiarState(s.code), {
          hosted: true,
          maxPlayers: message.maxPlayers ?? LIMITS.MAX_PLAYERS,
          version: s.version,
        });
      } else {
        if (!s.hosted)
          return fail(connId, "ROOM_NOT_FOUND", "No room with that code.");
        releaseExpiredSeats(s, ctx.now);
        if (s.phase !== "LOBBY") {
          return fail(
            connId,
            "IN_PROGRESS",
            "A round is being played. Try again in a moment.",
          );
        }
        if (s.players.length >= s.maxPlayers) {
          return fail(
            connId,
            "ROOM_FULL",
            `Room is full (${s.players.length}/${s.maxPlayers}).`,
          );
        }
        if (s.players.some((p) => nameKey(p.name) === nameKey(message.name)))
          return fail(connId, "NAME_TAKEN", "Someone already has that name.");
      }

      const taken = new Set(s.players.map((p) => p.avatar));
      const free = AVATARS.filter((a) => !taken.has(a));
      const avatar: AvatarId =
        message.avatar && !taken.has(message.avatar)
          ? message.avatar
          : free[Math.floor(ctx.random() * free.length)];
      const player: Player = {
        id: event.newSeatId,
        token: event.newToken,
        name: message.name,
        avatar,
        joinedAt: ctx.now,
        connected: true,
        disconnectedAt: null,
        left: false,
      };
      s.players.push(player);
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
      const round = s.round;
      const notTooLate = () =>
        s.phaseEndsAt === null || ctx.now <= s.phaseEndsAt;

      switch (message.type) {
        case "SET_AVATAR": {
          if (s.phase !== "LOBBY")
            return fail(
              connId,
              "WRONG_PHASE",
              "Change doodles in the waiting room.",
            );
          if (me.avatar === message.avatar) return { state: prev, effects: [] };
          if (s.players.some((p) => p.avatar === message.avatar))
            return fail(
              connId,
              "AVATAR_TAKEN",
              "That doodle is taken. Pick another.",
            );
          me.avatar = message.avatar;
          break;
        }

        case "SET_MAX_PLAYERS": {
          if (!isHost)
            return fail(connId, "NOT_HOST", "Only the host can change that.");
          if (s.phase !== "LOBBY")
            return fail(connId, "WRONG_PHASE", "Only in the lobby.");
          if (message.maxPlayers < s.players.length)
            return fail(
              connId,
              "INVALID_MESSAGE",
              `There are already ${s.players.length} players in the room.`,
            );
          s.maxPlayers = message.maxPlayers;
          break;
        }

        case "START": {
          if (!isHost)
            return fail(connId, "NOT_HOST", "Only the host can start.");
          if (s.phase !== "LOBBY")
            return fail(connId, "WRONG_PHASE", "A round is already running.");
          s.players = s.players.filter((p) => p.connected);
          if (s.players.length < LIMITS.MIN_PLAYERS)
            return fail(
              connId,
              "NOT_ENOUGH_PLAYERS",
              `Need at least ${LIMITS.MIN_PLAYERS} players to start.`,
            );
          s.round = {
            number: s.roundsPlayed + 1,
            pair: pickPair(s, ctx),
            imposterId:
              s.players[Math.floor(ctx.random() * s.players.length)].id,
            playerIds: s.players.map((p) => p.id),
            answers: {},
            tieBreak: false,
            tiedIds: [],
            discussionStartedAt: null,
            skips: [],
            votes: {},
            locked: [],
          };
          s.roundsPlayed += 1;
          s.lastResult = null;
          s.phase = "ANSWER";
          s.phaseEndsAt = ctx.now + LIAR_TIMINGS.ANSWER_MS;
          break;
        }

        case "ANSWER": {
          if (s.phase !== "ANSWER" || !round)
            return fail(connId, "WRONG_PHASE", "Answering is over.");
          if (!inRound(s, seatId))
            return fail(connId, "NOT_SEATED", "You're not in this round.");
          if (!notTooLate())
            return fail(connId, "TOO_LATE", "Time ran out for that answer.");
          if (seatId in round.answers)
            return fail(connId, "ALREADY_ANSWERED", "You've already answered.");
          round.answers[seatId] = normalizeName(message.text) || null;
          maybeEndEarly(s, ctx.now);
          break;
        }

        case "TOGGLE_SKIP": {
          if (s.phase !== "DISCUSSION" || !round)
            return fail(
              connId,
              "WRONG_PHASE",
              "Skipping is only for discussion.",
            );
          if (!inRound(s, seatId))
            return fail(connId, "NOT_SEATED", "You're not in this round.");
          const unlockMs = skipUnlockMs(round.tieBreak);
          if (ctx.now < (round.discussionStartedAt ?? ctx.now) + unlockMs)
            return fail(
              connId,
              "TOO_EARLY",
              `Skipping unlocks after ${unlockMs / 1000}s.`,
            );
          round.skips = round.skips.includes(seatId)
            ? round.skips.filter((id) => id !== seatId)
            : [...round.skips, seatId];
          maybeEndEarly(s, ctx.now);
          break;
        }

        case "CAST_VOTE": {
          if (s.phase !== "VOTING" || !round)
            return fail(connId, "WRONG_PHASE", "Not voting time.");
          if (!inRound(s, seatId))
            return fail(connId, "NOT_SEATED", "You're not in this round.");
          if (!notTooLate()) return fail(connId, "TOO_LATE", "Voting is over.");
          if (round.locked.includes(seatId))
            return fail(connId, "ALREADY_LOCKED", "Your vote is locked in.");
          if (
            message.targetId === seatId ||
            !inRound(s, message.targetId) ||
            seat(s, message.targetId)?.left
          )
            return fail(
              connId,
              "INVALID_TARGET",
              "You can't vote for that player.",
            );
          round.votes[seatId] = message.targetId;
          break;
        }

        case "LOCK_VOTE": {
          if (s.phase !== "VOTING" || !round)
            return fail(connId, "WRONG_PHASE", "Not voting time.");
          if (round.locked.includes(seatId))
            return fail(connId, "ALREADY_LOCKED", "Your vote is locked in.");
          if (!round.votes[seatId])
            return fail(connId, "INVALID_TARGET", "Pick someone first.");
          round.locked.push(seatId);
          maybeEndEarly(s, ctx.now);
          break;
        }

        case "PLAY_AGAIN": {
          if (!isHost)
            return fail(
              connId,
              "NOT_HOST",
              "Only the host can start a new round.",
            );
          if (s.phase !== "RESULT")
            return fail(connId, "WRONG_PHASE", "The round isn't over yet.");
          s.phase = "LOBBY";
          s.phaseEndsAt = null;
          s.round = null;
          s.players = s.players.filter((p) => p.connected);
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
      maybeEndEarly(s, ctx.now);
      break;
    }

    case "TICK": {
      const now = ctx.now;
      if (
        s.emptySince !== null &&
        now - s.emptySince >= TIMINGS.EMPTY_ROOM_TTL_MS
      ) {
        return {
          state: { ...initialLiarState(s.code), version: s.version + 1 },
          effects: [{ type: "CLEANUP" }],
        };
      }
      if (s.phaseEndsAt !== null && now >= s.phaseEndsAt) {
        if (s.phase === "ANSWER") startReveal(s, now);
        else if (s.phase === "REVEAL") startDiscussion(s, now);
        else if (s.phase === "DISCUSSION") startVoting(s, now);
        else if (s.phase === "VOTING") countVotes(s, now);
      }
      releaseExpiredSeats(s, now);
      break;
    }
  }

  checkPresence(s, ctx.now);
  ensureHost(s, ctx.now);

  // Everyone has gone: the room stops existing.
  if (s.hosted && !s.players.some((p) => present(p, ctx.now))) {
    return {
      state: { ...initialLiarState(s.code), version: prev.version + 1 },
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

export function liarNextWakeAt(s: LiarRoomState, now: number): number | null {
  const times: number[] = [];
  if (s.phaseEndsAt !== null) times.push(s.phaseEndsAt);
  for (const p of s.players) {
    if (!p.connected && p.disconnectedAt !== null) {
      const expiry = p.disconnectedAt + TIMINGS.RECONNECT_GRACE_MS;
      if (expiry > now) times.push(expiry);
    }
  }
  if (s.emptySince !== null)
    times.push(s.emptySince + TIMINGS.EMPTY_ROOM_TTL_MS);
  return times.length ? Math.min(...times) : null;
}

// ── Views ───────────────────────────────────────────────────────────

const ANSWERS_SHOWN = new Set(["REVEAL", "DISCUSSION", "VOTING", "RESULT"]);
const QUESTION_SHOWN = new Set(["DISCUSSION", "VOTING", "RESULT"]);

/** The only state ever broadcast. */
export function toLiarPublicState(s: LiarRoomState): LiarPublicState {
  const round = s.round;
  const here = eligible(s);
  const result = s.lastResult;
  return {
    code: s.code,
    version: s.version,
    phase: s.phase,
    phaseEndsAt: s.phaseEndsAt,
    maxPlayers: s.maxPlayers,
    hostId: s.hostId,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      connected: p.connected,
      left: p.left,
      isHost: p.id === s.hostId,
    })),
    round: round
      ? {
          number: round.number,
          playerIds: round.playerIds,
          answered: s.phase === "ANSWER" ? Object.keys(round.answers) : [],
          answers: ANSWERS_SHOWN.has(s.phase) ? { ...round.answers } : null,
          question: QUESTION_SHOWN.has(s.phase) ? round.pair.question : null,
          tieBreak: round.tieBreak,
          tiedIds: round.tiedIds,
          skipUnlocksAt:
            s.phase === "DISCUSSION" && round.discussionStartedAt !== null
              ? round.discussionStartedAt + skipUnlockMs(round.tieBreak)
              : null,
          skipCount:
            s.phase === "DISCUSSION"
              ? round.skips.filter((id) => here.some((p) => p.id === id)).length
              : 0,
          eligibleCount: here.length,
          lockedCount: s.phase === "VOTING" ? round.locked.length : 0,
        }
      : null,
    result:
      result && (s.phase === "RESULT" || s.phase === "LOBBY")
        ? {
            outcome: result.outcome,
            imposterId: result.imposterId,
            question: result.pair.question,
            imposterQuestion: result.pair.imposterQuestion,
            answers: { ...result.answers },
            tally: { ...result.tally },
            tieBreak: result.tieBreak,
          }
        : null,
  };
}

/** Sent only on the seat owner's connection. */
export function toLiarPrivateView(
  s: LiarRoomState,
  seatId: string,
): LiarPrivateView | null {
  const me = seat(s, seatId);
  if (!me) return null;
  const round = s.round;
  const dealt = Boolean(round && isDealt(s, seatId));
  const imposter = dealt && round!.imposterId === seatId;
  return {
    playerId: me.id,
    token: me.token,
    question: dealt
      ? imposter
        ? round!.pair.imposterQuestion
        : round!.pair.question
      : null,
    // Nobody knows until the real question is on the table.
    isImposter: dealt && QUESTION_SHOWN.has(s.phase) ? imposter : null,
    myAnswer: dealt ? (round!.answers[seatId] ?? null) : null,
    myVoteTargetId: dealt ? (round!.votes[seatId] ?? null) : null,
    myVoteLocked: Boolean(dealt && round!.locked.includes(seatId)),
    mySkip: Boolean(dealt && round!.skips.includes(seatId)),
  };
}

const isDealt = (s: LiarRoomState, id: string) =>
  s.phase !== "LOBBY" && inRound(s, id);
