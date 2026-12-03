import type { NotePath, NoteVersion, Vault } from "@carbon-lattice/core";
import { useEffect, useState } from "react";
import { errorText } from "../i18n/error-text";

export type NoteHistoryList =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; versions: NoteVersion[] };

/** The versions of the note at `path`, the newest first, kept up to date. */
export function useNoteHistory(vault: Vault, path: NotePath): NoteHistoryList {
  const [list, setList] = useState<{
    path: NotePath;
    list: NoteHistoryList;
  }>({ path, list: { status: "loading" } });

  useEffect(() => {
    let current = true;
    const load = () => {
      vault.history.list(path).then(
        (versions) => {
          if (current) setList({ path, list: { status: "ready", versions } });
        },
        (reason: unknown) => {
          if (current) {
            setList({
              path,
              list: { status: "error", message: errorText(reason) },
            });
          }
        },
      );
    };
    load();
    const stop = vault.on("history", (change) => {
      if (change.path === path) load();
    });
    return () => {
      current = false;
      stop();
    };
  }, [vault, path]);

  // Another note: nothing until its versions are read.
  return list.path === path ? list.list : { status: "loading" };
}
