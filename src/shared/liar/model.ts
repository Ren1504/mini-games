/**
 * Liar Liar: the authoritative room state held by the game server.
 *
 * SECURITY: contains secrets (both questions, the imposter's id, answers
 * before the reveal, tokens, live votes). Clients only ever get the
 * sanitized views from machine.ts.
 */
import type { Player } from "../model";

export type LiarPhase =
  "LOBBY" | "ANSWER" | "REVEAL" | "DISCUSSION" | "VOTING" | "RESULT";

export type QuestionPair = {
  id: string;
  /** Everyone's question. */
  question: string;
  /** The imposter's, written so its answers look like answers to `question`. */
  imposterQuestion: string;
};

export type LiarRound = {
  number: number;
  pair: QuestionPair;
  imposterId: string;
  /** Everyone dealt in, in join order. */
  playerIds: string[];
  /** Seat id → answer; null = pressed Done without one, or time ran out. */
  answers: Record<string, string | null>;
  /** The first vote was a tie: this is the extra discussion / revote. */
  tieBreak: boolean;
  /** Who was tied at the top of the first vote. */
  tiedIds: string[];
  discussionStartedAt: number | null;
  skips: string[];
  votes: Record<string, string>;
  locked: string[];
};

export type LiarOutcome =
  /** The imposter alone got the most votes: everyone else wins. */
  | "CAUGHT"
  /** Someone else got the most votes, nobody voted, or a second tie. */
  | "ESCAPED"
  | "IMPOSTER_FLED"
  | "TOO_FEW_PLAYERS";

export type LiarResult = {
  outcome: LiarOutcome;
  imposterId: string;
  pair: QuestionPair;
  answers: Record<string, string | null>;
  /** targetId → votes in the deciding vote. Who voted for whom stays secret. */
  tally: Record<string, number>;
  tieBreak: boolean;
};

export type LiarRoomState = {
  code: string;
  hosted: boolean;
  hostId: string | null;
  maxPlayers: number;
  phase: LiarPhase;
  phaseEndsAt: number | null;
  players: Player[];
  round: LiarRound | null;
  lastResult: LiarResult | null;
  roundsPlayed: number;
  /** Question ids used this session (no repeats until all are used). */
  usedIds: string[];
  emptySince: number | null;
  version: number;
};
