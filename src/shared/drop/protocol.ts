/**
 * Doodle Drop: the WebSocket protocol, validated with zod on both ends.
 * Same shape as Chess: clients send intents, the server checks them and
 * broadcasts STATE to everyone; YOU carries your seat id and token.
 */
import { z } from "zod";
import { avatarSchema, nameSchema } from "../protocol";
import { COLS, TURN_SECONDS } from "./config";

const seatIdSchema = z.string().min(1).max(64);
const tokenSchema = z.string().min(16).max(128);
const sideSchema = z.enum(["purple", "green"]);
const columnSchema = z
  .number()
  .int()
  .min(0)
  .max(COLS - 1);

// ── Client → server (intents) ───────────────────────────────────────

export const dropClientMessageSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("JOIN"),
      mode: z.enum(["host", "join"]),
      name: nameSchema,
      avatar: avatarSchema.optional(),
      token: tokenSchema.optional(),
    })
    .strict(),
  /** Host, waiting room: seconds per turn (0 = no timer). */
  z
    .object({ type: z.literal("SET_TIMER"), seconds: z.literal(TURN_SECONDS) })
    .strict(),
  z.object({ type: z.literal("SET_AVATAR"), avatar: avatarSchema }).strict(),
  /** Host, waiting room, both players here. */
  z.object({ type: z.literal("START") }).strict(),
  z.object({ type: z.literal("DROP"), col: columnSchema }).strict(),
  z.object({ type: z.literal("GIVE_UP") }).strict(),
  /** Give up your seat for good (mid-game this loses the game). */
  z.object({ type: z.literal("LEAVE") }).strict(),
  z
    .object({ type: z.literal("PING"), clientTime: z.number().finite() })
    .strict(),
]);

export type DropClientMessage = z.infer<typeof dropClientMessageSchema>;

/** Parses a raw WebSocket frame. Never throws. */
export function parseDropClientMessage(
  raw: unknown,
): { ok: true; message: DropClientMessage } | { ok: false; error: string } {
  if (typeof raw !== "string" || raw.length > 1_000)
    return { ok: false, error: "Bad frame" };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Not JSON" };
  }
  const result = dropClientMessageSchema.safeParse(json);
  return result.success
    ? { ok: true, message: result.data }
    : {
        ok: false,
        error: result.error.issues[0]?.message ?? "Invalid message",
      };
}

// ── Server → client ─────────────────────────────────────────────────

export const dropPlayerSchema = z
  .object({
    id: seatIdSchema,
    name: z.string(),
    avatar: avatarSchema,
    connected: z.boolean(),
    /** Server time when a dropped player's grace period runs out. */
    awayUntil: z.number().nullable(),
    isHost: z.boolean(),
    /** Games won against the current opponent. */
    wins: z.number().int().nonnegative(),
  })
  .strict();

export const dropGameSchema = z
  .object({
    number: z.number().int().positive(),
    purpleId: seatIdSchema,
    greenId: seatIdSchema,
    /** Columns played so far; purple drops first. */
    moves: z.array(columnSchema),
    /** Server time when the player to move runs out of time. */
    turnEndsAt: z.number().nullable(),
  })
  .strict();

export const dropOutcomeSchema = z.enum([
  "LINE",
  "FULL",
  "GAVE_UP",
  "TIMEOUT",
  /** Left, or disconnected and didn't come back in time. */
  "ABANDONED",
]);

const resultSideSchema = z
  .object({ id: seatIdSchema, name: z.string() })
  .strict();

export const dropResultSchema = z
  .object({
    number: z.number().int().positive(),
    outcome: dropOutcomeSchema,
    winner: sideSchema.nullable(),
    purple: resultSideSchema,
    green: resultSideSchema,
    moves: z.array(columnSchema),
  })
  .strict();

export const dropPublicStateSchema = z
  .object({
    code: z.string(),
    version: z.number().int().nonnegative(),
    phase: z.enum(["LOBBY", "PLAYING"]),
    hostId: seatIdSchema.nullable(),
    /** Turn timer for the next game (host's choice). */
    turnSeconds: z.number().int().nonnegative(),
    players: z.array(dropPlayerSchema),
    game: dropGameSchema.nullable(),
    /** The last finished game, shown in the waiting room. */
    result: dropResultSchema.nullable(),
  })
  .strict();

export const dropPrivateViewSchema = z
  .object({ playerId: seatIdSchema, token: tokenSchema })
  .strict();

export const dropErrorCodeSchema = z.enum([
  "ROOM_NOT_FOUND",
  "CODE_IN_USE",
  "ROOM_FULL",
  "NAME_TAKEN",
  "AVATAR_TAKEN",
  "NOT_HOST",
  "WRONG_PHASE",
  "NOT_ENOUGH_PLAYERS",
  "NOT_YOUR_TURN",
  "COLUMN_FULL",
  "NOT_SEATED",
  "INVALID_MESSAGE",
  "RATE_LIMITED",
  /** This seat was taken over by a newer tab/connection. */
  "REPLACED",
]);

export const dropServerMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("STATE"), state: dropPublicStateSchema }).strict(),
  z.object({ type: z.literal("YOU"), you: dropPrivateViewSchema }).strict(),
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
      code: dropErrorCodeSchema,
      message: z.string(),
    })
    .strict(),
]);

export type DropPlayer = z.infer<typeof dropPlayerSchema>;
export type DropGame = z.infer<typeof dropGameSchema>;
export type DropOutcome = z.infer<typeof dropOutcomeSchema>;
export type DropResult = z.infer<typeof dropResultSchema>;
export type DropPublicState = z.infer<typeof dropPublicStateSchema>;
export type DropPrivateView = z.infer<typeof dropPrivateViewSchema>;
export type DropErrorCode = z.infer<typeof dropErrorCodeSchema>;
export type DropServerMessage = z.infer<typeof dropServerMessageSchema>;
