"use client";

import { useCallback } from "react";
import { roomIdentity, type Identity } from "@/components/room/identity";
import {
  useGameRoom,
  type GameServerMessage,
  type RoomError as GameRoomError,
} from "@/components/room/useGameRoom";
import { DROP_PARTY_NAME } from "@/shared/drop/config";
import {
  dropServerMessageSchema,
  type DropClientMessage,
  type DropErrorCode,
  type DropPrivateView,
  type DropPublicState,
} from "@/shared/drop/protocol";

/** Doodle Drop rooms' saved names, doodles and seat tokens. */
export const dropIdentity = roomIdentity("doodle-drop");

const JOIN_ERRORS: ReadonlySet<DropErrorCode> = new Set([
  "ROOM_NOT_FOUND",
  "CODE_IN_USE",
  "ROOM_FULL",
  "NAME_TAKEN",
]);

export type DropRoomError = GameRoomError<DropErrorCode>;

const parse = (data: unknown) => {
  const r = dropServerMessageSchema.safeParse(data);
  return r.success
    ? (r.data as GameServerMessage<
        DropPublicState,
        DropPrivateView,
        DropErrorCode
      >)
    : null;
};

const joinMessage = (
  id: Identity,
  token: string | undefined,
): DropClientMessage => ({
  type: "JOIN",
  mode: id.mode,
  name: id.name,
  ...(id.avatar ? { avatar: id.avatar } : {}),
  ...(token ? { token } : {}),
});

/** Live connection to a Doodle Drop room (see useGameRoom). */
export function useDropRoom(code: string, identity: Identity | null) {
  const room = useGameRoom({
    code,
    identity,
    party: DROP_PARTY_NAME,
    parse,
    joinErrors: JOIN_ERRORS,
    joinMessage,
    saveToken: dropIdentity.saveToken,
  });
  const { send: sendAny } = room;
  /** Typed send: only Doodle Drop messages. */
  const send = useCallback(
    (message: DropClientMessage) => sendAny(message),
    [sendAny],
  );
  return { ...room, send };
}

export type DropRoomApi = ReturnType<typeof useDropRoom>;
