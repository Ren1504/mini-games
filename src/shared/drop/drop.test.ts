import { describe, expect, it } from "vitest";
import { COLS, DROP_TIMINGS, ROWS, type TurnSeconds } from "./config";
import {
  dropNextWakeAt,
  initialDropState,
  reduceDrop,
  toDropPublicState,
  type DropEvent,
  type DropIntent,
} from "./machine";
import { dropPublicStateSchema, parseDropClientMessage } from "./protocol";
import { canDrop, gameEnd, pieces, winningCells } from "./rules";

const key = (c: { col: number; row: number }) => `${c.col},${c.row}`;

/** A full board with no line: depth-first, never dropping a winner. */
function drawnGame(moves: number[] = []): number[] | null {
  if (moves.length === COLS * ROWS) return moves;
  for (const col of [0, 2, 4, 6, 1, 3, 5]) {
    if (!canDrop(moves, col)) continue;
    const next = [...moves, col];
    if (winningCells(next).length) continue;
    const found = drawnGame(next);
    if (found) return found;
  }
  return null;
}
const DRAW = drawnGame()!;

describe("rules", () => {
  it("stacks buttons from the bottom and alternates sides", () => {
    expect(pieces([3, 3, 2])).toEqual([
      { col: 3, row: 0, side: "purple" },
      { col: 3, row: 1, side: "green" },
      { col: 2, row: 0, side: "purple" },
    ]);
  });

  it.each([
    ["across", [0, 0, 1, 1, 2, 2, 3], ["0,0", "1,0", "2,0", "3,0"]],
    ["up", [0, 1, 0, 1, 0, 1, 0], ["0,0", "0,1", "0,2", "0,3"]],
    [
      "diagonal up",
      [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3],
      ["0,0", "1,1", "2,2", "3,3"],
    ],
    [
      "diagonal down",
      [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3],
      ["3,3", "4,2", "5,1", "6,0"],
    ],
  ])("finds four in a row %s", (_name, moves, cells) => {
    expect(winningCells(moves).map(key).sort()).toEqual(cells);
    expect(gameEnd(moves)).toBe("LINE");
    expect(gameEnd(moves.slice(0, -1))).toBeNull();
  });

  it("finds lines longer than four", () => {
    expect(winningCells([0, 0, 1, 1, 2, 2, 4, 4, 5, 6, 3])).toHaveLength(6);
  });

  it("never wraps around the edges", () => {
    expect(gameEnd([4, 4, 5, 5, 6, 6, 0])).toBeNull();
  });

  it("refuses full and unknown columns", () => {
    expect(canDrop([2, 2, 2, 2, 2, 2], 2)).toBe(false);
    for (const col of [-1, 7, 1.5]) expect(canDrop([], col)).toBe(false);
  });

  it("calls a full board with no line a draw", () => {
    expect(DRAW).toHaveLength(42);
    expect(gameEnd(DRAW)).toBe("FULL");
  });
});

function room(randomValue = 0.1) {
  let s = initialDropState("AB2CD");
  let now = 1_000_000;
  const run = (e: DropEvent) => {
    const r = reduceDrop(s, e, { now, random: () => randomValue });
    s = r.state;
    const err = r.effects.find((x) => x.type === "ERROR");
    return { ...r, error: err?.type === "ERROR" ? err.code : null };
  };
  const api = {
    get s() {
      return s;
    },
    get now() {
      return now;
    },
    advance(ms: number) {
      now += ms;
      return run({ type: "TICK" });
    },
    /** Time passes but the alarm hasn't fired yet. */
    lag(ms: number) {
      now += ms;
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
    act: (id: string, message: DropIntent) =>
      run({ type: "INTENT", connId: `c-${id}`, seatId: id, message }),
    drop: (id: string) => run({ type: "DISCONNECT", seatId: id }),
    started(seconds: TurnSeconds = 0) {
      api.join("ann", "host");
      api.join("bob");
      api.act("ann", { type: "SET_TIMER", seconds });
      api.act("ann", { type: "START" });
      return api;
    },
    play(...cols: number[]) {
      for (const col of cols) {
        const g = s.game!;
        const id = g.moves.length % 2 === 0 ? g.purpleId : g.greenId;
        const r = api.act(id, { type: "DROP", col });
        if (r.error) throw new Error(`${col}: ${r.error}`);
      }
      return api;
    },
  };
  return api;
}
/** Purple wins across the bottom. */
const PURPLE_WINS = [0, 0, 1, 1, 2, 2, 3];
const wins = (r: ReturnType<typeof room>) =>
  Object.fromEntries(toDropPublicState(r.s).players.map((p) => [p.id, p.wins]));

describe("room", () => {
  it("seats two players and turns everyone else away", () => {
    const r = room();
    expect(r.join("x").error).toBe("ROOM_NOT_FOUND");
    r.join("ann", "host");
    expect(r.join("ANN").error).toBe("NAME_TAKEN");
    expect(r.act("ann", { type: "START" }).error).toBe("NOT_ENOUGH_PLAYERS");
    r.join("bob");
    expect(r.join("cid").error).toBe("ROOM_FULL");
    expect(r.join("dan", "host").error).toBe("CODE_IN_USE");
    expect(r.act("bob", { type: "START" }).error).toBe("NOT_HOST");
    expect(r.act("bob", { type: "SET_TIMER", seconds: 15 }).error).toBe(
      "NOT_HOST",
    );
  });

  it("enforces turns and full jars", () => {
    const r = room().started();
    expect(r.act("bob", { type: "DROP", col: 0 }).error).toBe("NOT_YOUR_TURN");
    r.play(0, 0, 0, 0, 0, 0);
    expect(r.act("ann", { type: "DROP", col: 0 }).error).toBe("COLUMN_FULL");
  });

  it("ends on four in a row, counts the win and swaps who goes first", () => {
    const r = room()
      .started()
      .play(...PURPLE_WINS);
    expect(r.s.result).toMatchObject({ outcome: "LINE", winner: "purple" });
    expect(r.s.phase).toBe("LOBBY");
    expect(wins(r)).toEqual({ ann: 1, bob: 0 });
    r.act("ann", { type: "START" });
    expect(r.s.game?.purpleId).toBe("bob");
    r.play(...PURPLE_WINS);
    expect(wins(r)).toEqual({ ann: 1, bob: 1 });
    r.act("ann", { type: "START" });
    expect(r.s.game?.purpleId).toBe("ann");
  });

  it("picks the first starter at random", () => {
    expect(room(0.9).started().s.game?.purpleId).toBe("bob");
  });

  it("draws on a full board without scoring", () => {
    const r = room()
      .started()
      .play(...DRAW);
    expect(r.s.result).toMatchObject({ outcome: "FULL", winner: null });
    expect(wins(r)).toEqual({ ann: 0, bob: 0 });
  });

  it("giving up hands the game to the opponent, on either turn", () => {
    for (const quitter of ["ann", "bob"]) {
      const r = room().started();
      r.act(quitter, { type: "GIVE_UP" });
      expect(r.s.result).toMatchObject({
        outcome: "GAVE_UP",
        winner: quitter === "ann" ? "green" : "purple",
      });
      expect(r.act(quitter, { type: "GIVE_UP" }).error).toBe("WRONG_PHASE");
    }
  });

  it("restarts the timer every turn and times out the player to move", () => {
    const r = room().started(15);
    r.advance(14_000);
    r.play(3);
    expect(dropNextWakeAt(r.s, r.now)).toBe(r.now + 15_000);
    r.advance(14_999);
    expect(r.s.phase).toBe("PLAYING");
    r.advance(1);
    expect(r.s.result).toMatchObject({ outcome: "TIMEOUT", winner: "purple" });
  });

  it("a drop that arrives after the deadline still loses", () => {
    const r = room().started(15);
    r.lag(15_000);
    r.act("ann", { type: "DROP", col: 0 });
    expect(r.s.result).toMatchObject({ outcome: "TIMEOUT", winner: "green" });
  });

  it("has no deadline without a timer", () => {
    const r = room().started(0);
    expect(dropNextWakeAt(r.s, r.now)).toBeNull();
  });

  it("gives a dropped player 60s to come back", () => {
    const r = room().started();
    r.drop("bob");
    r.advance(DROP_TIMINGS.RECONNECT_GRACE_MS - 1);
    r.join("again", "join", "bob-token-0123456789abcdef");
    expect(r.s.players.find((p) => p.id === "bob")?.connected).toBe(true);
    r.drop("bob");
    r.advance(DROP_TIMINGS.RECONNECT_GRACE_MS);
    expect(r.s.result).toMatchObject({
      outcome: "ABANDONED",
      winner: "purple",
    });
  });

  it("leaving loses, a new opponent resets the score, an empty room closes", () => {
    const r = room().started();
    r.act("bob", { type: "LEAVE" });
    expect(r.s.result).toMatchObject({
      outcome: "ABANDONED",
      winner: "purple",
    });
    expect(wins(r)).toEqual({ ann: 1 });
    r.join("cid");
    expect(wins(r)).toEqual({ ann: 0, cid: 0 });
    r.act("ann", { type: "LEAVE" });
    expect(r.s.hostId).toBe("cid");
    const end = r.act("cid", { type: "LEAVE" });
    expect(end.effects).toContainEqual({ type: "CLEANUP" });
    expect(r.join("eve").error).toBe("ROOM_NOT_FOUND");
    expect(r.join("ann", "host", "ann-token-0123456789abcdef").error).toBe(
      "ROOM_NOT_FOUND",
    );
  });

  it("broadcasts a valid state without tokens", () => {
    const pub = toDropPublicState(room().started(30).play(1, 2).s);
    expect(dropPublicStateSchema.safeParse(pub).success).toBe(true);
    expect(JSON.stringify(pub)).not.toContain("token");
  });

  it("rejects malformed messages", () => {
    const bad = [
      { type: "DROP", col: 7 },
      { type: "DROP", col: 0.5 },
      { type: "SET_TIMER", seconds: 1 },
      { type: "NOPE" },
    ];
    for (const m of bad)
      expect(parseDropClientMessage(JSON.stringify(m)).ok).toBe(false);
    expect(parseDropClientMessage("{").ok).toBe(false);
  });
});
