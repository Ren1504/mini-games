import { describe, expect, it } from "vitest";
import { LIAR_QUESTIONS } from "../../data/liar-questions";
import { TIMINGS } from "../config";
import { LIAR_TIMINGS } from "./config";
import {
  initialLiarState,
  liarNextWakeAt,
  reduceLiar,
  toLiarPrivateView,
  toLiarPublicState,
  topVoted,
  type LiarEvent,
  type LiarIntent,
} from "./machine";
import {
  liarPrivateViewSchema,
  liarPublicStateSchema,
  parseLiarClientMessage,
} from "./protocol";

const PAIR = {
  id: "t1",
  question: "How many hours of sleep do you need?",
  imposterQuestion: "How many pets would be too many?",
};

/** Deterministic room: random() always returns `r` (0 → first player is the imposter). */
function room(r = 0) {
  let s = initialLiarState("AB2CD");
  let now = 1_000_000;
  const run = (e: LiarEvent) => {
    const out = reduceLiar(s, e, {
      now,
      random: () => r,
      questions: [PAIR],
    });
    s = out.state;
    const err = out.effects.find((x) => x.type === "ERROR");
    return { ...out, error: err?.type === "ERROR" ? err.code : null };
  };
  const api = {
    get s() {
      return s;
    },
    get pub() {
      return toLiarPublicState(s);
    },
    you: (id: string) => toLiarPrivateView(s, id)!,
    advance(ms: number) {
      now += ms;
      return run({ type: "TICK" });
    },
    join(id: string, mode: "host" | "join" = "join", token?: string) {
      return run({
        type: "JOIN",
        connId: `c-${id}`,
        message: { type: "JOIN", mode, name: id, ...(token ? { token } : {}) },
        newSeatId: id,
        newToken: `${id}-token-0123456789abcdef`,
      });
    },
    act: (id: string, message: LiarIntent) =>
      run({ type: "INTENT", connId: `c-${id}`, seatId: id, message }),
    drop: (id: string) => run({ type: "DISCONNECT", seatId: id }),
    /** ann (host, the imposter with r = 0), bob, cid, dan; round started. */
    started(n = 4) {
      const ids = ["ann", "bob", "cid", "dan", "eve"].slice(0, n);
      api.join(ids[0], "host");
      for (const id of ids.slice(1)) api.join(id);
      api.act("ann", { type: "START" });
      return ids;
    },
    answerAll(ids: string[]) {
      for (const id of ids) api.act(id, { type: "ANSWER", text: `${id}!` });
    },
    toVoting(ids: string[]) {
      api.answerAll(ids);
      api.advance(LIAR_TIMINGS.REVEAL_MS);
      api.advance(LIAR_TIMINGS.DISCUSSION_MS);
    },
    vote(votes: Record<string, string>) {
      for (const [voter, target] of Object.entries(votes)) {
        api.act(voter, { type: "CAST_VOTE", targetId: target });
        api.act(voter, { type: "LOCK_VOTE" });
      }
    },
  };
  return api;
}

describe("Liar Liar round", () => {
  it("deals everyone a question, the imposter a different one, and tells nobody", () => {
    const r = room();
    const ids = r.started();
    expect(r.s.phase).toBe("ANSWER");
    expect(r.you("ann").question).toBe(PAIR.imposterQuestion);
    for (const id of ids.slice(1))
      expect(r.you(id).question).toBe(PAIR.question);
    for (const id of ids) expect(r.you(id).isImposter).toBeNull();
    const pub = JSON.stringify(r.pub);
    expect(pub).not.toContain(PAIR.question);
    expect(pub).not.toContain(PAIR.imposterQuestion);
    expect(pub).not.toContain("token");
    expect(liarPublicStateSchema.safeParse(r.pub).success).toBe(true);
    expect(liarPrivateViewSchema.safeParse(r.you("bob")).success).toBe(true);
  });

  it("only shows who answered until everyone is done, then reveals answers", () => {
    const r = room();
    const ids = r.started();
    r.act("bob", { type: "ANSWER", text: "  eight   hours " });
    expect(r.pub.round?.answered).toEqual(["bob"]);
    expect(r.pub.round?.answers).toBeNull();
    expect(JSON.stringify(r.pub)).not.toContain("eight");
    expect(r.act("bob", { type: "ANSWER", text: "nine" }).error).toBe(
      "ALREADY_ANSWERED",
    );
    // Done with nothing written counts as no answer.
    r.act("cid", { type: "ANSWER", text: "" });
    r.act("dan", { type: "ANSWER", text: "7" });
    expect(r.s.phase).toBe("ANSWER");
    r.act("ann", { type: "ANSWER", text: "3" });
    expect(r.s.phase).toBe("REVEAL");
    expect(r.pub.round?.answers).toEqual({
      ann: "3",
      bob: "eight hours",
      cid: null,
      dan: "7",
    });
    expect(r.pub.round?.question).toBeNull();
    expect(r.you("ann").isImposter).toBeNull();
    void ids;
  });

  it("time running out leaves the missing answers empty", () => {
    const r = room();
    r.started();
    r.act("bob", { type: "ANSWER", text: "8" });
    r.advance(LIAR_TIMINGS.ANSWER_MS);
    expect(r.s.phase).toBe("REVEAL");
    expect(r.pub.round?.answers).toMatchObject({ bob: "8", ann: null });
  });

  it("reveals the question after 15s, and only then tells the imposter", () => {
    const r = room();
    const ids = r.started();
    r.answerAll(ids);
    r.advance(LIAR_TIMINGS.REVEAL_MS - 1);
    expect(r.s.phase).toBe("REVEAL");
    r.advance(1);
    expect(r.s.phase).toBe("DISCUSSION");
    expect(r.pub.round?.question).toBe(PAIR.question);
    expect(JSON.stringify(r.pub)).not.toContain(PAIR.imposterQuestion);
    expect(r.you("ann").isImposter).toBe(true);
    expect(r.you("bob").isImposter).toBe(false);
    expect(liarNextWakeAt(r.s, 0)).toBe(
      r.s.round!.discussionStartedAt! + LIAR_TIMINGS.DISCUSSION_MS,
    );
  });

  it("skip to voting unlocks after 20s and needs everyone", () => {
    const r = room();
    const ids = r.started();
    r.answerAll(ids);
    r.advance(LIAR_TIMINGS.REVEAL_MS);
    expect(r.act("bob", { type: "TOGGLE_SKIP" }).error).toBe("TOO_EARLY");
    r.advance(LIAR_TIMINGS.SKIP_UNLOCK_MS);
    for (const id of ids.slice(0, 3)) r.act(id, { type: "TOGGLE_SKIP" });
    expect(r.pub.round?.skipCount).toBe(3);
    expect(r.s.phase).toBe("DISCUSSION");
    r.act("dan", { type: "TOGGLE_SKIP" });
    expect(r.s.phase).toBe("VOTING");
  });

  it("catches the imposter with the most votes", () => {
    const r = room();
    const ids = r.started();
    r.toVoting(ids);
    expect(r.act("bob", { type: "CAST_VOTE", targetId: "bob" }).error).toBe(
      "INVALID_TARGET",
    );
    r.vote({ bob: "ann", cid: "ann", dan: "bob", ann: "bob" });
    // 2–2 is a tie: not yet decided.
    expect(r.s.phase).toBe("DISCUSSION");
    const r2 = room();
    r2.toVoting(r2.started());
    r2.vote({ bob: "ann", cid: "ann", dan: "ann", ann: "bob" });
    expect(r2.pub.result).toMatchObject({
      outcome: "CAUGHT",
      imposterId: "ann",
      question: PAIR.question,
      imposterQuestion: PAIR.imposterQuestion,
      tally: { ann: 3, bob: 1 },
      tieBreak: false,
    });
  });

  it("lets the imposter escape when someone else gets the most votes", () => {
    const r = room();
    r.toVoting(r.started());
    r.vote({ bob: "cid", cid: "dan", dan: "cid", ann: "cid" });
    expect(r.pub.result?.outcome).toBe("ESCAPED");
  });

  it("lets the imposter escape when nobody votes", () => {
    const r = room();
    r.toVoting(r.started());
    r.advance(LIAR_TIMINGS.VOTE_MS);
    expect(r.pub.result?.outcome).toBe("ESCAPED");
  });

  it("a tie gets a 60s discussion (skip after 10s) and a revote for anyone", () => {
    const r = room();
    const ids = r.started();
    r.toVoting(ids);
    r.vote({ bob: "ann", cid: "ann", dan: "cid", ann: "cid" });
    expect(r.s.phase).toBe("DISCUSSION");
    expect(r.pub.round).toMatchObject({
      tieBreak: true,
      tiedIds: ["ann", "cid"],
    });
    expect(r.s.phaseEndsAt).toBe(
      r.s.round!.discussionStartedAt! + LIAR_TIMINGS.TIEBREAK_MS,
    );
    expect(r.act("bob", { type: "TOGGLE_SKIP" }).error).toBe("TOO_EARLY");
    r.advance(LIAR_TIMINGS.TIEBREAK_SKIP_UNLOCK_MS);
    for (const id of ids) r.act(id, { type: "TOGGLE_SKIP" });
    expect(r.s.phase).toBe("VOTING");
    expect(r.s.phaseEndsAt).toBe(liarNextWakeAt(r.s, 0));
    // Anyone can be voted for in the revote, not just the tied players.
    r.vote({ bob: "dan", cid: "dan", dan: "ann", ann: "dan" });
    expect(r.pub.result).toMatchObject({ outcome: "ESCAPED", tieBreak: true });
  });

  it("a second tie lets the imposter escape", () => {
    const r = room();
    r.toVoting(r.started());
    r.vote({ bob: "ann", cid: "ann", dan: "cid", ann: "cid" });
    r.advance(LIAR_TIMINGS.TIEBREAK_MS);
    r.vote({ bob: "ann", cid: "ann", dan: "cid", ann: "cid" });
    expect(r.pub.result?.outcome).toBe("ESCAPED");
  });

  it("ends early if the imposter leaves, and keeps rounds going for the rest", () => {
    const r = room();
    r.started();
    r.drop("ann");
    r.advance(TIMINGS.RECONNECT_GRACE_MS);
    expect(r.pub.result?.outcome).toBe("IMPOSTER_FLED");
    const r2 = room();
    const ids = r2.started();
    r2.drop("dan");
    // Dan's gone: the others answering is enough.
    r2.answerAll(ids.slice(0, 3));
    expect(r2.s.phase).toBe("REVEAL");
  });

  it("plays again from the lobby with a fresh round, and closes when empty", () => {
    const r = room();
    const ids = r.started(3);
    r.toVoting(ids);
    r.vote({ bob: "ann", cid: "ann", ann: "bob" });
    expect(r.act("bob", { type: "PLAY_AGAIN" }).error).toBe("NOT_HOST");
    r.act("ann", { type: "PLAY_AGAIN" });
    expect(r.s.phase).toBe("LOBBY");
    expect(r.pub.result?.outcome).toBe("CAUGHT");
    r.act("ann", { type: "START" });
    expect(r.s.round?.number).toBe(2);
    expect(r.join("late").error).toBe("IN_PROGRESS");
    for (const id of ids) r.drop(id);
    const end = r.advance(TIMINGS.RECONNECT_GRACE_MS);
    expect(end.effects).toContainEqual({ type: "CLEANUP" });
    expect(r.join("x").error).toBe("ROOM_NOT_FOUND");
  });

  it("needs 3 players and the host to start", () => {
    const r = room();
    r.join("ann", "host");
    r.join("bob");
    expect(r.act("ann", { type: "START" }).error).toBe("NOT_ENOUGH_PLAYERS");
    r.join("cid");
    expect(r.act("bob", { type: "START" }).error).toBe("NOT_HOST");
    expect(r.act("ann", { type: "START" }).error).toBeNull();
  });
});

describe("Liar Liar helpers", () => {
  it("finds everyone tied at the top", () => {
    expect(topVoted({})).toEqual([]);
    expect(topVoted({ a: "x", b: "y", c: "x" })).toEqual(["x"]);
    expect(topVoted({ a: "x", b: "y" }).sort()).toEqual(["x", "y"]);
  });

  it("limits answers to 40 characters", () => {
    const ok = parseLiarClientMessage(
      JSON.stringify({ type: "ANSWER", text: "a".repeat(40) }),
    );
    const long = parseLiarClientMessage(
      JSON.stringify({ type: "ANSWER", text: "a".repeat(41) }),
    );
    expect(ok.ok).toBe(true);
    expect(long.ok).toBe(false);
  });

  it("has ~120 question pairs, each real question asked once", () => {
    expect(LIAR_QUESTIONS.length).toBeGreaterThanOrEqual(115);
    // The liar's plain prompts ("Name an animal") may repeat; the questions
    // everyone answers may not.
    const asked = LIAR_QUESTIONS.map((q) => q.question.toLowerCase());
    expect(new Set(asked).size).toBe(asked.length);
    for (const q of LIAR_QUESTIONS) {
      expect(q.question).toMatch(/\?$/);
      expect(q.imposterQuestion.trim().length).toBeGreaterThan(3);
      expect(q.imposterQuestion).not.toBe(q.question);
    }
  });

  it("never lets a random number pick turn into an age under 18", () => {
    for (const q of LIAR_QUESTIONS) {
      if (!/\bage\b/i.test(q.question)) continue;
      const low = Number(/between (\d+)/i.exec(q.imposterQuestion)?.[1]);
      if (Number.isFinite(low)) expect(low).toBeGreaterThanOrEqual(18);
    }
  });
});
