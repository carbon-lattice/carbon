import { createSignal, useSignal } from "../../../lib/signal";
import { readStoredJson, writeStoredJson } from "../../../lib/storage";
import {
  parseLayouts,
  withLayout,
  withMoved,
  type PanelsLayout,
  type SavedLayout,
} from "./saved-layouts";
import type { WorkspaceState } from "../workspace-state";

/*
 * The saved layouts of each vault, on this device as the tabs left open
 * are (`workspace-store.ts`): they fit this screen.
 */
const keyOf = (root: string) => `carbon.layouts:${root}`;

const changes = createSignal();
/** The layouts of the vaults asked for, by their roots. */
const loaded = new Map<string, readonly SavedLayout[]>();

function layoutsOf(root: string): readonly SavedLayout[] {
  let layouts = loaded.get(root);
  if (layouts === undefined) {
    layouts = parseLayouts(readStoredJson(keyOf(root)));
    loaded.set(root, layouts);
  }
  return layouts;
}

function set(root: string, layouts: readonly SavedLayout[]): void {
  loaded.set(root, layouts);
  writeStoredJson(keyOf(root), layouts);
  changes.notify();
}

/** The saved layouts of the vault at `root`, in the order they were made. */
export function useSavedLayouts(root: string): readonly SavedLayout[] {
  return useSignal(changes, () => layoutsOf(root));
}

/** Saves a layout under `name`, over the one of that name if there is one. */
export function saveLayout(
  root: string,
  name: string,
  workspace: WorkspaceState,
  panels: PanelsLayout,
): void {
  set(
    root,
    withLayout(layoutsOf(root), crypto.randomUUID(), name, workspace, panels),
  );
}

export function deleteLayout(root: string, id: string): void {
  set(
    root,
    layoutsOf(root).filter((layout) => layout.id !== id),
  );
}

/** A note or folder of the vault was moved: the layouts follow it. */
export function moveInLayouts(root: string, from: string, to: string): void {
  const layouts = layoutsOf(root);
  if (layouts.length > 0) set(root, withMoved(layouts, from, to));
}
