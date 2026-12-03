import type { NotePath } from "@carbon-lattice/core";
import { createSignal, useSignal } from "../../lib/signal";

/** What a version shown in place of its note is compared with. */
export type VersionCompare =
  /** The version before it: what this version changed. */
  | "previous"
  /** The note as it is now: what putting it back would change. */
  | "current";

/** A version of a note shown in the pane of the note, in place of its text. */
export interface VersionPreview {
  path: NotePath;
  id: number;
  compare: VersionCompare;
}

let shown: VersionPreview | null = null;
const changes = createSignal();
let compare: VersionCompare = "previous";

function set(next: VersionPreview | null): void {
  shown = next;
  changes.notify();
}

/** Shows the version `id` of the note at `path` in its active pane. */
export function showVersion(path: NotePath, id: number): void {
  set({ path, id, compare });
}

/** Compares the version shown with another text; kept for the next one. */
export function compareWith(next: VersionCompare): void {
  compare = next;
  if (shown !== null) set({ ...shown, compare });
}

/** Back to the text of the note. */
export function closeVersion(): void {
  if (shown !== null) set(null);
}

export function useVersionPreview(): VersionPreview | null {
  return useSignal(changes, () => shown);
}

const panelAsked = createSignal();

/** Asks the shell to show the history of the open note. */
export function showHistoryPanel(): void {
  panelAsked.notify();
}

/** Calls `listener` when something asks for the history panel. */
export const onHistoryPanelAsked = panelAsked.subscribe;
