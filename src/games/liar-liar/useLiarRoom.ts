"use client";

import { useCallback } from "react";
import type { ConnectionStatus } from "@/components/room/ConnectionDot";
import {
  useGameRoom,
  type GameServerMessage,
  type RoomError as GameRoomError,
} from "@/components/room/useGameRoom";
import { LIAR_PARTY_NAME } from "@/shared/liar/config";
import {
  liarServerMessageSchema as serverMessageSchema,
  type LiarClientMessage as ClientMessage,
  type LiarErrorCode as ErrorCode,
  type LiarPrivateView as PrivateView,
  type LiarPublicState as PublicState,
} from "@/shared/liar/protocol";
import { roomIdentity, type Identity } from "@/components/room/identity";

/** Liar Liar rooms' saved names, doodles and seat tokens. */
export const liarIdentity = roomIdentity("liar-liar");

export type { ConnectionStatus };
export { useCountdown } from "@/components/room/useGameRoom";

/** Errors that mean "you couldn't get a seat" (shown on the join screen). */
const JOIN_ERRORS: ReadonlySet<ErrorCode> = new Set([
  "ROOM_NOT_FOUND",
  "CODE_IN_USE",
  "ROOM_FULL",
  "IN_PROGRESS",
  "NAME_TAKEN",
]);

export type LiarRoomError = GameRoomError<ErrorCode>;

const parse = (data: unknown) => {
  const r = serverMessageSchema.safeParse(data);
  return r.success
    ? (r.data as GameServerMessage<PublicState, PrivateView, ErrorCode>)
    : null;
};

const joinMessage = (
  id: Identity,
  token: string | undefined,
): ClientMessage => ({
  type: "JOIN",
  mode: id.mode,
  name: id.name,
  ...(id.avatar ? { avatar: id.avatar } : {}),
  ...(token ? { token } : {}),
  ...(id.mode === "host" && id.maxPlayers ? { maxPlayers: id.maxPlayers } : {}),
});

/** Liar Liar's live room connection (see useGameRoom). */
export function useLiarRoom(code: string, identity: Identity | null) {
  const room = useGameRoom({
    code,
    identity,
    party: LIAR_PARTY_NAME,
    parse,
    joinErrors: JOIN_ERRORS,
    joinMessage,
    saveToken: liarIdentity.saveToken,
  });
  const { send: sendAny } = room;
  /** Typed send: only Liar Liar's own messages. */
  const send = useCallback(
    (message: ClientMessage) => sendAny(message),
    [sendAny],
  );
  return { ...room, send };
}
