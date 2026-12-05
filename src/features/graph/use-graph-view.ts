import { useEffect, useMemo } from "react";
import { useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { createSignal, useSignal } from "../../lib/signal";
import { graphEnabledPreference } from "./graph-options";

/** The command that shows or hides the graph of the whole vault. */
export const TOGGLE_GRAPH = "graph.toggle";

// Whether the graph of the vault is shown: the note area draws it, the
// button in the top row and the command change it.
const changes = createSignal();
let open = false;

function set(next: boolean): void {
  if (next === open) return;
  open = next;
  changes.notify();
}

/** Shows the graph of the vault in place of the notes, or hides it. */
export function toggleGraph(): void {
  set(!open);
}

/** Hides the graph of the vault: a note was opened, or Escape. */
export function closeGraph(): void {
  set(false);
}

/** Whether the graph of the vault is shown, kept up to date. */
export function useGraphOpen(): boolean {
  return useSignal(changes, () => open);
}

export interface GraphViewState {
  /** The note area shows the graph in place of the notes. */
  open: boolean;
  toggle(): void;
  close(): void;
}

/**
 * Whether the graph is shown, and the command that shows or hides it, for
 * the note area of an open vault; the graph is hidden as the vault closes,
 * and as its module is turned off, which takes the command away too.
 */
export function useGraphView(): GraphViewState {
  const t = useT();
  const enabled = graphEnabledPreference.use();
  const shown = useGraphOpen() && enabled;
  useEffect(() => closeGraph, []);
  useEffect(() => {
    if (!enabled) closeGraph();
  }, [enabled]);
  useCommands(
    useMemo(
      () =>
        enabled
          ? [{ id: TOGGLE_GRAPH, title: t("graph.toggle"), run: toggleGraph }]
          : [],
      [t, enabled],
    ),
  );
  return { open: shown, toggle: toggleGraph, close: closeGraph };
}
