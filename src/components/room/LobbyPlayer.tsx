import { DoodleAvatar } from "@/components/sketch/DoodleAvatar";
import type { AvatarId } from "@/shared/config";

type RoomPlayer = {
  name: string;
  avatar: AvatarId;
  connected: boolean;
  awayUntil: number | null;
  isHost: boolean;
};

/** A player in the waiting room. */
export function LobbyPlayer({
  player,
  isYou,
  serverNow,
}: {
  player: RoomPlayer;
  isYou: boolean;
  serverNow: number;
}) {
  const awaySeconds =
    player.awayUntil != null
      ? Math.max(0, Math.ceil((player.awayUntil - serverNow) / 1000))
      : null;
  return (
    <div className="flex min-h-14 items-center gap-3 border-b border-[var(--rule-line)] py-1">
      <DoodleAvatar
        avatar={player.avatar}
        size={40}
        crown={player.isHost}
        faded={!player.connected}
      />
      <span className="min-w-0 flex-1 truncate font-hand text-2xl">
        {player.name}
        {isYou && <span className="text-sketch"> (you)</span>}
        <span className="sr-only">{player.isHost ? ", host" : ""}</span>
      </span>
      {awaySeconds !== null && (
        <span className="shrink-0 font-note text-lg text-crayon-orange">
          reconnecting… {awaySeconds}s
        </span>
      )}
    </div>
  );
}
