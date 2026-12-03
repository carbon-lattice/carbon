import { log } from "../log/log";
import { parseWorkspace } from "./workspace-parse";
import { type WorkspaceState } from "./workspace-state";
import { readStoredJson } from "../../lib/storage";

/**
 * The panes and tabs of each vault, remembered on this device between
 * starts, in the local storage of the WebView as the preferences are:
 * a layout is how this screen is used, not part of the notes, so it does
 * not travel with the vault.
 */
const keyOf = (root: string) => `carbon.workspace:${root}`;

/** What was left open in the vault at `root`, or `null` if nothing valid. */
export function loadWorkspace(root: string): WorkspaceState | null {
  // Damaged or no storage: the vault opens as it would the first time.
  const stored = readStoredJson(keyOf(root));
  return stored === null ? null : parseWorkspace(stored);
}

/** Remembers what is open in the vault at `root`. */
export function saveWorkspace(root: string, state: WorkspaceState): void {
  try {
    localStorage.setItem(keyOf(root), JSON.stringify(state));
  } catch (reason) {
    log.warn("Could not remember the open notes", reason);
  }
}
