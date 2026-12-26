import type { NotePath } from "@carbon-lattice/core";
import { createContext, useContext } from "react";
import type { DropTarget, OpenTarget, WorkspaceState } from "./workspace-state";
import type { SplitDirection } from "./layout-tree";

export type { DropTarget, OpenTarget } from "./workspace-state";
export type { Edge, SplitDirection } from "./layout-tree";

/** A pane as the UI shows it: one note. */
export interface PaneInfo {
  /** Stays while the pane does: a key for it. */
  id: number;
  /** The note the pane shows. */
  path: NotePath;
  canGoBack: boolean;
  canGoForward: boolean;
}

/** A tab as the UI shows it. */
export interface TabInfo {
  id: number;
  /** The note of its active pane: what the tab is called by. */
  path: NotePath;
  /** Its active pane, by its id. */
  pane: number;
  /** The notes of its panes, in reading order: one, or several split. */
  notes: readonly NotePath[];
}

/** The panes of a tab as they are laid out: a pane, or a split of parts. */
export type LayoutInfo =
  | { kind: "pane"; pane: PaneInfo }
  | {
      kind: "split";
      /** Stays while the split does: a key for it, and for `resizeSplit`. */
      id: number;
      direction: SplitDirection;
      children: readonly LayoutInfo[];
      /** The share of the split each part takes; they add up to 1. */
      sizes: readonly number[];
    };

/** A place in a note to show once the note is open. */
export interface Reveal {
  path: NotePath;
  /** Offset in the text of the note. */
  at: number;
  /** Tells two requests for the same place apart. */
  id: number;
}

/**
 * The notes that are open in a vault: a row of tabs, each one note or
 * several split side by side and one above another, as the tabs of a
 * terminal that splits. Each pane has its own back and forward history.
 * One tab is shown, and in it one pane is active: the one the user works in.
 */
export interface Workspace {
  /** The note of the active pane. `null` if none. */
  path: NotePath | null;
  canGoBack: boolean;
  canGoForward: boolean;
  tabs: readonly TabInfo[];
  activeTabId: number | null;
  /** The panes of the shown tab as they are laid out; `null` with no tab. */
  layout: LayoutInfo | null;
  /** The panes of the shown tab, in reading order. */
  panes: readonly PaneInfo[];
  activePaneId: number | null;
  /**
   * Where the editor of a note should go, asked for by the last `open`.
   * Any other step through the tabs drops it.
   */
  reveal: Reveal | null;

  /**
   * Shows a note (`OpenTarget`): by default (`here`) in the pane that shows
   * it already, in this tab or another, else in the active pane as the next
   * step of its history; `pane` there in any case. `newTab` in a new tab,
   * `beside` in the pane beside, made if needed, `splitRight` and
   * `splitDown` in a new pane of the tab. With `at`, the editor goes to
   * that offset of the text.
   */
  open(path: NotePath, options?: { target?: OpenTarget; at?: number }): void;
  activateTab(id: number): void;
  /** Closes a tab with all its panes. */
  closeTab(id: number): void;
  /** Closes a pane; the last one of a tab closes the tab. */
  closePane(id: number): void;
  /** Moves the active pane one step through its history. */
  back(): void;
  forward(): void;
  /** Makes a pane the active one, by its id; its tab is shown. */
  focusPane(id: number): void;
  /** Opens the note of pane `id` in a new pane at its right or below it. */
  split(id: number, direction: SplitDirection): void;
  /** Moves tab `id` to another place in the row, or into the panes of the shown tab. */
  moveTab(id: number, to: DropTarget): void;
  /** Moves pane `id` to a tab of its own, or beside another pane. */
  movePane(id: number, to: DropTarget): void;
  /** Sets the shares of the parts of split `id`. */
  resizeSplit(id: number, sizes: readonly number[]): void;

  /** The tabs and panes as they are stored, for a saved layout. */
  state: WorkspaceState;
  /** Puts the tabs of a saved layout in place of all that are open. */
  restore(state: WorkspaceState): void;

  /** Tells that a note or folder was moved, so the open notes follow it. */
  moved(from: string, to: string): void;
  /** Tells that a note or folder was deleted: it leaves tabs and history. */
  removed(path: string): void;

  /**
   * An editor registers how to write its unsaved edits. Returns a function
   * that takes the registration back.
   */
  onFlush(flush: () => Promise<void>): () => void;
  /**
   * Writes the unsaved edits of the shown notes. Await it before moving,
   * renaming or deleting files, so the edits go to the file they belong to.
   */
  flush(): Promise<void>;
}

export const WorkspaceContext = createContext<Workspace | null>(null);

/** The workspace of the open vault. Needs a `WorkspaceProvider` above. */
export function useWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext);
  if (workspace === null) {
    throw new Error("useWorkspace needs a WorkspaceProvider above it");
  }
  return workspace;
}
