/**
 * Liar Liar: every tunable number in one place. Player counts, names and
 * the reconnect grace come from Imposter's config (same rooms).
 *
 * Shared by the Next.js client and the /party game server: keep this file
 * dependency-free and use relative imports only.
 */

export const LIAR_TIMINGS = {
  /** Everyone answers their question. */
  ANSWER_MS: 60_000,
  /** Answers shown around the table before the question is revealed. */
  REVEAL_MS: 15_000,
  DISCUSSION_MS: 120_000,
  /** "Skip to voting" unlocks this long into the discussion. */
  SKIP_UNLOCK_MS: 20_000,
  /** A tie at the top: one more, shorter discussion… */
  TIEBREAK_MS: 60_000,
  TIEBREAK_SKIP_UNLOCK_MS: 10_000,
  /** …and both votes last this long. */
  VOTE_MS: 30_000,
} as const;

export const ANSWER_MAX_CHARS = 40;

/** The PartyServer party name (kebab-case of the Durable Object binding). */
export const LIAR_PARTY_NAME = "liar-room";
