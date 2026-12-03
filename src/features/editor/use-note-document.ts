import type { NotePath, Vault } from "@carbon-lattice/core";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useWorkspace } from "../workspace/workspace";
import { sessionFor, type NoteDocument } from "./note-session";

export { handOver, type NoteDocument } from "./note-session";

export interface NoteDocumentActions {
  /** Tell it the whole text after every edit; it is saved after a pause. */
  edited(text: string): void;
  /** Saves now, without waiting for a pause. Also retries a failed save. */
  saveNow(): void;
  /** Resolves a conflict: the text in the editor replaces the disk version. */
  keepMine(): void;
  /**
   * Resolves a conflict: the editor shows the disk version and the unsaved
   * edits are dropped. If the note was deleted on disk, it is closed.
   */
  useDisk(): void;
  /**
   * Connects the editor to the other editors of the note, in other panes:
   * `apply` receives the whole text after each edit made in one of them.
   * Returns how to disconnect.
   */
  connect(apply: (text: string) => void): () => void;
}

/**
 * One open note in one editor: its text, read once and shared with every
 * other editor of the note (`NoteSession`), and where its edits stand.
 * `lead` tells whether this editor is the one that asks the user about
 * the note, such as what to do with a conflict, so it is asked once.
 */
export function useNoteDocument(
  vault: Vault,
  path: NotePath,
): [NoteDocument, NoteDocumentActions, { lead: boolean }] {
  const { onFlush, removed } = useWorkspace();
  const session = useMemo(() => sessionFor(vault, path), [vault, path]);
  const [user] = useState(() => Symbol("editor"));

  useEffect(
    () =>
      session.use(user, {
        close: () => removed(session.path),
        onFlush,
      }),
    [session, user, removed, onFlush],
  );

  const state = useSyncExternalStore(session.subscribe, session.getState);
  const lead = useSyncExternalStore(session.subscribe, session.lead) === user;

  // The text to show: what the other editors of the note hold now, edits
  // not saved yet included, taken once each time the note is read again.
  // Taken later, it could be behind what this editor holds.
  const key = state.status === "ready" ? state.revision : state.status;
  const [shown, setShown] = useState(() => ({
    session,
    key,
    text: session.text,
  }));
  let text = shown.text;
  if (shown.session !== session || shown.key !== key) {
    text = session.text;
    setShown({ session, key, text });
  }
  const shownDocument = useMemo<NoteDocument>(
    () => (state.status === "ready" ? { ...state, text } : state),
    [state, text],
  );

  const edited = useCallback(
    (next: string) => session.edited(user, next),
    [session, user],
  );
  const connect = useCallback(
    (apply: (text: string) => void) => session.connect(user, apply),
    [session, user],
  );
  const actions = useMemo<NoteDocumentActions>(
    () => ({
      edited,
      connect,
      saveNow: () => session.saveNow(),
      keepMine: () => session.keepMine(),
      useDisk: () => session.useDisk(),
    }),
    [session, edited, connect],
  );

  return [shownDocument, actions, { lead }];
}
