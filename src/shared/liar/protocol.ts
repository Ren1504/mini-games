/**
 * Liar Liar: the WebSocket protocol, validated with zod on both ends.
 * Same frames as Imposter (STATE to everyone, YOU only to its owner,
 * PONG, ERROR) and the same rooms, names and doodles.
 */
import { z } from "zod";
import { LIMITS } from "../config";
import { avatarSchema, nameSchema, normalizeName } from "../protocol";
import { ANSWER_MAX_CHARS } from "./config";

const seatIdSchema = z.string().min(1).max(64);
const tokenSchema = z.string().min(16).max(128);

/** Trimmed; empty means "Done" without an answer. */
export const answerSchema = z
  .string()
  .transform(normalizeName)
  .refine(
    (s) => [...s].length <= ANSWER_MAX_CHARS,
    `At most ${ANSWER_MAX_CHARS} characters`,
  );

const maxPlayersSchema = z
  .number()
  .int()
  .min(LIMITS.MIN_PLAYERS)
  .max(LIMITS.MAX_PLAYERS);

// ── Client → server (intents) ───────────────────────────────────────

export const liarClientMessageSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("JOIN"),
      mode: z.enum(["host", "join"]),
      name: nameSchema,
      avatar: avatarSchema.optional(),
      token: tokenSchema.optional(),
      maxPlayers: maxPlayersSchema.optional(),
    })
    .strict(),
  z.object({ type: z.literal("START") }).strict(),
  z
    .object({
      type: z.literal("SET_MAX_PLAYERS"),
      maxPlayers: maxPlayersSchema,
    })
    .strict(),
  z.object({ type: z.literal("SET_AVATAR"), avatar: avatarSchema }).strict(),
  /** "Done": with an answer, or empty to skip. Once per round. */
  z.object({ type: z.literal("ANSWER"), text: answerSchema }).strict(),
  z.object({ type: z.literal("TOGGLE_SKIP") }).strict(),
  z.object({ type: z.literal("CAST_VOTE"), targetId: seatIdSchema }).strict(),
  z.object({ type: z.literal("LOCK_VOTE") }).strict(),
  z.object({ type: z.literal("PLAY_AGAIN") }).strict(),
  z
    .object({ type: z.literal("PING"), clientTime: z.number().finite() })
    .strict(),
]);

export type LiarClientMessage = z.infer<typeof liarClientMessageSchema>;

/** Parses a raw WebSocket frame. Never throws. */
export function parseLiarClientMessage(
  raw: unknown,
): { ok: true; message: LiarClientMessage } | { ok: false; error: string } {
  if (typeof raw !== "string" || raw.length > 2_000)
    return { ok: false, error: "Bad frame" };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Not JSON" };
  }
  const result = liarClientMessageSchema.safeParse(json);
  return result.success
    ? { ok: true, message: result.data }
    : {
        ok: false,
        error: result.error.issues[0]?.message ?? "Invalid message",
      };
}

// ── Server → client ─────────────────────────────────────────────────

const answersSchema = z.record(z.string(), z.string().nullable());

export const liarPlayerSchema = z
  .object({
    id: seatIdSchema,
    name: z.string(),
    avatar: avatarSchema,
    connected: z.boolean(),
    left: z.boolean(),
    isHost: z.boolean(),
  })
  .strict();

/** What everyone may know. No question until DISCUSSION, no imposter. */
export const liarRoundSchema = z
  .object({
    number: z.number().int().positive(),
    playerIds: z.array(seatIdSchema),
    /** ANSWER: who has pressed Done (not what they wrote). */
    answered: z.array(seatIdSchema),
    /** From REVEAL on: everyone's answers. */
    answers: answersSchema.nullable(),
    /** From DISCUSSION on: the real question. */
    question: z.string().nullable(),
    tieBreak: z.boolean(),
    tiedIds: z.array(seatIdSchema),
    skipUnlocksAt: z.number().nullable(),
    skipCount: z.number().int().nonnegative(),
    eligibleCount: z.number().int().nonnegative(),
    lockedCount: z.number().int().nonnegative(),
  })
  .strict();

export const liarResultSchema = z
  .object({
    outcome: z.enum(["CAUGHT", "ESCAPED", "IMPOSTER_FLED", "TOO_FEW_PLAYERS"]),
    imposterId: seatIdSchema,
    question: z.string(),
    imposterQuestion: z.string(),
    answers: answersSchema,
    tally: z.record(z.string(), z.number().int().nonnegative()),
    tieBreak: z.boolean(),
  })
  .strict();

export const liarPublicStateSchema = z
  .object({
    code: z.string(),
    version: z.number().int().nonnegative(),
    phase: z.enum([
      "LOBBY",
      "ANSWER",
      "REVEAL",
      "DISCUSSION",
      "VOTING",
      "RESULT",
    ]),
    phaseEndsAt: z.number().nullable(),
    maxPlayers: z.number().int(),
    hostId: seatIdSchema.nullable(),
    players: z.array(liarPlayerSchema),
    round: liarRoundSchema.nullable(),
    result: liarResultSchema.nullable(),
  })
  .strict();

export const liarPrivateViewSchema = z
  .object({
    playerId: seatIdSchema,
    token: tokenSchema,
    /** Your own question (the imposter's looks just as normal). */
    question: z.string().nullable(),
    /** Null until the question is revealed: nobody knows before that. */
    isImposter: z.boolean().nullable(),
    myAnswer: z.string().nullable(),
    myVoteTargetId: seatIdSchema.nullable(),
    myVoteLocked: z.boolean(),
    mySkip: z.boolean(),
  })
  .strict();

export const liarErrorCodeSchema = z.enum([
  "ROOM_NOT_FOUND",
  "CODE_IN_USE",
  "ROOM_FULL",
  "IN_PROGRESS",
  "NAME_TAKEN",
  "AVATAR_TAKEN",
  "NOT_HOST",
  "WRONG_PHASE",
  "TOO_LATE",
  "TOO_EARLY",
  "ALREADY_ANSWERED",
  "INVALID_TARGET",
  "ALREADY_LOCKED",
  "NOT_ENOUGH_PLAYERS",
  "NOT_SEATED",
  "INVALID_MESSAGE",
  "RATE_LIMITED",
  "REPLACED",
]);

export const liarServerMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("STATE"), state: liarPublicStateSchema }).strict(),
  z.object({ type: z.literal("YOU"), you: liarPrivateViewSchema }).strict(),
  z
    .object({
      type: z.literal("PONG"),
      clientTime: z.number(),
      serverTime: z.number(),
    })
    .strict(),
  z
    .object({
      type: z.literal("ERROR"),
      code: liarErrorCodeSchema,
      message: z.string(),
    })
    .strict(),
]);

export type LiarPlayer = z.infer<typeof liarPlayerSchema>;
export type LiarPublicRound = z.infer<typeof liarRoundSchema>;
export type LiarPublicResult = z.infer<typeof liarResultSchema>;
export type LiarPublicState = z.infer<typeof liarPublicStateSchema>;
export type LiarPrivateView = z.infer<typeof liarPrivateViewSchema>;
export type LiarErrorCode = z.infer<typeof liarErrorCodeSchema>;
export type LiarServerMessage = z.infer<typeof liarServerMessageSchema>;
