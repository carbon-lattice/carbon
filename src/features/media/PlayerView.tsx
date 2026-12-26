import type { Vault } from "@carbon-lattice/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { errorText } from "../i18n/error-text";
import { FileBar } from "./FileBar";
import { FileFailure } from "./FileFailure";
import { mediaUrl } from "./media-source";
import { createPlayer } from "./player";

/** An audio or video file of the vault in a tab. Give it a `key` of its path. */
export function PlayerView({
  vault,
  path,
  kind,
  history,
}: {
  vault: Vault;
  path: string;
  kind: "audio" | "video";
  history?: ReactNode;
}) {
  const place = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    let url: string | null = null;
    let player: HTMLMediaElement | null = null;
    mediaUrl(vault, path).then(
      (address) => {
        if (!current) {
          URL.revokeObjectURL(address);
          return;
        }
        url = address;
        player = createPlayer(kind, address, null);
        place.current?.replaceChildren(player);
      },
      (reason: unknown) => {
        if (current) setError(errorText(reason));
      },
    );
    return () => {
      current = false;
      player?.pause();
      if (url !== null) URL.revokeObjectURL(url);
    };
  }, [vault, path, kind]);

  return (
    <div className="flex h-full flex-col">
      <FileBar path={path} history={history} />
      {error === null ? (
        <div
          ref={place}
          className="flex min-h-0 flex-1 items-center justify-center p-4 [&>audio]:w-full [&>audio]:max-w-xl [&>video]:max-h-full [&>video]:max-w-full"
        />
      ) : (
        <FileFailure path={path} message={error} />
      )}
    </div>
  );
}
