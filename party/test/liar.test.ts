/**
 * LiarRoom against the REAL Durable Object, inside workerd: real
 * WebSockets, real storage, real alarms, real eviction.
 */
import { env, evictDurableObject, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { LiarRoomState } from "../../src/shared/liar/model";

import type {
  LiarClientMessage,
  LiarPrivateView,
  LiarPublicState,
  LiarServerMessage,
} from "../../src/shared/liar/protocol";

type Client = {
  ws: WebSocket;
  inbox: LiarServerMessage[];
  send: (m: LiarClientMessage) => void;
};

const BASE = "http://liar.test/parties/liar-room/";

async function connect(code: string): Promise<Client> {
  const res = await exports.default.fetch(BASE + code, {
    headers: { Upgrade: "websocket" },
  });
  expect(res.status).toBe(101);
  const ws = res.webSocket!;
  ws.accept();
  const inbox: LiarServerMessage[] = [];
  ws.addEventListener("message", (e) =>
    inbox.push(JSON.parse(String(e.data)) as LiarServerMessage),
  );
  return { ws, inbox, send: (m) => ws.send(JSON.stringify(m)) };
}

/** Waits (up to 3s) for a message matching `match`. */
async function waitFor<T extends LiarServerMessage>(
  c: Client,
  match: (m: LiarServerMessage) => m is T,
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

type Of<K extends LiarServerMessage["type"]> = Extract<
  LiarServerMessage,
  { type: K }
>;
const isYou = (m: LiarServerMessage): m is Of<"YOU"> => m.type === "YOU";
const isError = (m: LiarServerMessage): m is Of<"ERROR"> => m.type === "ERROR";

const you = async (c: Client): Promise<LiarPrivateView> =>
  (await waitFor(c, isYou)).you;
async function stateWhere(
  c: Client,
  ok: (s: LiarPublicState) => boolean,
): Promise<LiarPublicState> {
  return (
    await waitFor(c, (m): m is Of<"STATE"> => m.type === "STATE" && ok(m.state))
  ).state;
}

const stub = (code: string) => env.LiarRoom.get(env.LiarRoom.idFromName(code));

const PLAYERS = ["Ann", "Bob", "Cid"] as const;

/** Three players seated and the round started. */
async function started(code: string) {
  const clients: Client[] = [];
  const views: LiarPrivateView[] = [];
  for (const [i, name] of PLAYERS.entries()) {
    const c = await connect(code);
    c.send({ type: "JOIN", mode: i === 0 ? "host" : "join", name });
    views.push(await you(c));
    clients.push(c);
  }
  await stateWhere(clients[0], (s) => s.players.length === 3);
  clients[0].send({ type: "START" });
  for (const c of clients) await stateWhere(c, (s) => s.phase === "ANSWER");
  return { clients, views };
}

describe("LiarRoom Durable Object", () => {
  it("is routed separately and needs a hosted room", async () => {
    const c = await connect("LYR22");
    c.send({ type: "JOIN", mode: "join", name: "Ann" });
    expect((await waitFor(c, isError)).code).toBe("ROOM_NOT_FOUND");
  });

  it("hands out the questions privately and reveals answers once all are in", async () => {
    const { clients } = await started("LYR33");
    const questions = await Promise.all(
      clients.map(async (c) => {
        const v = await waitFor(
          c,
          (m): m is Of<"YOU"> => m.type === "YOU" && m.you.question !== null,
        );
        return v.you.question!;
      }),
    );
    // Exactly one player has a different question.
    const counts = new Map<string, number>();
    for (const q of questions) counts.set(q, (counts.get(q) ?? 0) + 1);
    expect([...counts.values()].sort()).toEqual([1, 2]);
    for (const c of clients) {
      const all = JSON.stringify(c.inbox.filter((m) => m.type === "STATE"));
      for (const q of counts.keys()) expect(all).not.toContain(q);
    }
    clients.forEach((c, i) => c.send({ type: "ANSWER", text: `answer ${i}` }));
    const reveal = await stateWhere(clients[1], (s) => s.phase === "REVEAL");
    expect(Object.values(reveal.round!.answers!).sort()).toEqual([
      "answer 0",
      "answer 1",
      "answer 2",
    ]);
    expect(reveal.round!.question).toBeNull();
  });

  it("schedules each phase as a storage alarm", async () => {
    await started("LYR44");
    const { saved, alarm } = await runInDurableObject(
      stub("LYR44"),
      async (_instance, state) => ({
        saved: await state.storage.get<LiarRoomState>("liar"),
        alarm: await state.storage.getAlarm(),
      }),
    );
    expect(saved?.phase).toBe("ANSWER");
    expect(alarm).toBe(saved!.phaseEndsAt);
  });

  it("restores a seat and its question after the object is evicted", async () => {
    const code = "LYR55";
    const { clients, views } = await started(code);
    const before = await waitFor(
      clients[1],
      (m): m is Of<"YOU"> => m.type === "YOU" && m.you.question !== null,
    );
    clients[1].ws.close();
    await evictDurableObject(stub(code), { webSockets: "close" });
    const back = await connect(code);
    back.send({
      type: "JOIN",
      mode: "join",
      name: "Bob",
      token: views[1].token,
    });
    const again = await waitFor(
      back,
      (m): m is Of<"YOU"> => m.type === "YOU" && m.you.question !== null,
    );
    expect(again.you.playerId).toBe(views[1].playerId);
    expect(again.you.question).toBe(before.you.question);
  });

  it("keeps latecomers out while a round is on", async () => {
    await started("LYR66");
    const late = await connect("LYR66");
    late.send({ type: "JOIN", mode: "join", name: "Dan" });
    expect((await waitFor(late, isError)).code).toBe("IN_PROGRESS");
  });
});
