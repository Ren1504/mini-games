/**
 * Doodle Drop: every tunable number in one place.
 *
 * Shared by the Next.js client and the /party game server, so keep this
 * file dependency-free and use relative imports only.
 */

export const DROP_TIMINGS = {
  /** Mid-game, a dropped player who isn't back within this long loses. */
  RECONNECT_GRACE_MS: 60_000,
  /** Room storage is wiped this long after the last player leaves. */
  EMPTY_ROOM_TTL_MS: 10 * 60_000,
} as const;

/** Seconds per turn the host can pick; 0 means no timer. */
export const TURN_SECONDS = [0, 15, 30] as const;
export type TurnSeconds = (typeof TURN_SECONDS)[number];
export const DEFAULT_TURN_SECONDS: TurnSeconds = 30;

export const DROP_PLAYERS = 2;
export const COLS = 7;
export const ROWS = 6;
export const LINE = 4;

/** The PartyServer party name (kebab-case of the Durable Object binding). */
export const DROP_PARTY_NAME = "drop-room";
