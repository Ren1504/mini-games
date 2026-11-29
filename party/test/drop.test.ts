/**
 * DropRoom against the REAL Durable Object, inside workerd: real
 * WebSockets, real storage, real alarms, real eviction.
 */
import { env, evictDurableObject, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { DropRoomState } from "../../src/shared/drop/machine";
import type {
  DropClientMessage,
  DropPrivateView,
  DropPublicState,
  DropServerMessage,
} from "../../src/shared/drop/protocol";

type Client = {
  ws: WebSocket;
  inbox: DropServerMessage[];
  send: (m: DropClientMessage) => void;
};

const BASE = "http://drop.test/parties/drop-room/";

async function connect(code: string): Promise<Client> {
  const res = await exports.default.fetch(BASE + code, {
    headers: { Upgrade: "websocket" },
  });
  expect(res.status).toBe(101);
  const ws = res.webSocket!;
  ws.accept();
  const inbox: DropServerMessage[] = [];
  ws.addEventListener("message", (e) =>
    inbox.push(JSON.parse(String(e.data)) as DropServerMessage),
  );
  return { ws, inbox, send: (m) => ws.send(JSON.stringify(m)) };
}

/** Waits (up to 3s) for a message matching `match`. */
async function waitFor<T extends DropServerMessage>(
  c: Client,
  match: (m: DropServerMessage) => m is T,
): Promise<T> {
  for (let i = 0; i < 150; i++) {
    const found = [...c.inbox].reverse().find(match);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(
    `timed out; inbox: ${JSON.stringify(c.inbox.map((m) => m.type))}`,
  );
}

type Of<K extends DropServerMessage["type"]> = Extract<
  DropServerMessage,
  { type: K }
>;
const isYou = (m: DropServerMessage): m is Of<"YOU"> => m.type === "YOU";
const isError = (m: DropServerMessage): m is Of<"ERROR"> => m.type === "ERROR";

const you = async (c: Client): Promise<DropPrivateView> =>
  (await waitFor(c, isYou)).you;
async function stateWhere(
  c: Client,
  ok: (s: DropPublicState) => boolean,
): Promise<DropPublicState> {
  return (
    await waitFor(c, (m): m is Of<"STATE"> => m.type === "STATE" && ok(m.state))
  ).state;
}

const stub = (code: string) => env.DropRoom.get(env.DropRoom.idFromName(code));

/** Host + guest seated and the game started; returns who goes first. */
async function startedGame(code: string, seconds: 0 | 15 = 0) {
  const ann = await connect(code);
  ann.send({ type: "JOIN", mode: "host", name: "Ann", avatar: "cat" });
  const annView = await you(ann);
  const bob = await connect(code);
  bob.send({ type: "JOIN", mode: "join", name: "Bob", avatar: "dog" });
  await stateWhere(ann, (s) => s.players.length === 2);
  ann.send({ type: "SET_TIMER", seconds });
  await stateWhere(ann, (s) => s.turnSeconds === seconds);
  ann.send({ type: "START" });
  const state = await stateWhere(bob, (s) => s.phase === "PLAYING");
  const annFirst = state.game!.purpleId === annView.playerId;
  return {
    ann,
    bob,
    purple: annFirst ? ann : bob,
    green: annFirst ? bob : ann,
  };
}

describe("DropRoom Durable Object", () => {
  it("is routed separately and needs a hosted room", async () => {
    const c = await connect("DRP22");
    c.send({ type: "JOIN", mode: "join", name: "Ann" });
    expect((await waitFor(c, isError)).code).toBe("ROOM_NOT_FOUND");
  });

  it("plays a whole game and reports it, with the score, to both", async () => {
    const { purple, green, ann, bob } = await startedGame("DRP33");
    const moves = [0, 0, 1, 1, 2, 2, 3];
    for (const [i, col] of moves.entries()) {
      (i % 2 === 0 ? purple : green).send({ type: "DROP", col });
      await stateWhere(
        ann,
        (s) => (s.game?.moves.length ?? moves.length) >= i + 1,
      );
    }
    for (const c of [ann, bob]) {
      const end = await stateWhere(c, (s) => s.result !== null);
      expect(end.result).toMatchObject({
        outcome: "LINE",
        winner: "purple",
        moves,
      });
      expect(end.players.map((p) => p.wins).sort()).toEqual([0, 1]);
    }
  });

  it("rejects out-of-turn drops and malformed columns", async () => {
    const { purple, green } = await startedGame("DRP44");
    green.send({ type: "DROP", col: 0 });
    expect((await waitFor(green, isError)).code).toBe("NOT_YOUR_TURN");
    purple.send({ type: "DROP", col: 9 });
    expect((await waitFor(purple, isError)).code).toBe("INVALID_MESSAGE");
  });

  it("schedules the turn deadline as a storage alarm", async () => {
    await startedGame("DRP55", 15);
    const { saved, alarm } = await runInDurableObject(
      stub("DRP55"),
      async (_instance, state) => ({
        saved: await state.storage.get<DropRoomState>("drop"),
        alarm: await state.storage.getAlarm(),
      }),
    );
    expect(alarm).toBe(saved!.game!.turnStartedAt + 15_000);
  });

  it("restores a seat and the game after the object is evicted", async () => {
    const code = "DRP66";
    const { purple, bob } = await startedGame(code);
    purple.send({ type: "DROP", col: 3 });
    const before = await you(bob);
    await stateWhere(bob, (s) => s.game?.moves.length === 1);
    bob.ws.close();

    await evictDurableObject(stub(code), { webSockets: "close" });

    const back = await connect(code);
    back.send({
      type: "JOIN",
      mode: "join",
      name: "Bob",
      token: before.token,
    });
    expect((await you(back)).playerId).toBe(before.playerId);
    const state = await stateWhere(back, (s) => s.phase === "PLAYING");
    expect(state.game?.moves).toEqual([3]);
  });

  it("closes the room once both players leave", async () => {
    const { ann, bob } = await startedGame("DRP77");
    ann.send({ type: "LEAVE" });
    await stateWhere(bob, (s) => s.players.length === 1);
    bob.send({ type: "LEAVE" });
    const late = await connect("DRP77");
    await new Promise((r) => setTimeout(r, 100));
    late.send({ type: "JOIN", mode: "join", name: "Cid" });
    expect((await waitFor(late, isError)).code).toBe("ROOM_NOT_FOUND");
  });
});
