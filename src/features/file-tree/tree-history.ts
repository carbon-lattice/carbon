import { useCallback, useRef, useState } from "react";

/**
 * A change made in the tree that "undo" can take back and "redo" make
 * again: a move or a rename (from `from` to `to`), a copy of `source`
 * made at `path`, or what was at `path` moved to the trash of the vault,
 * where `id` names it; `fromNote` if from the menu of the open note
 * (`useDeleteNote`), not in the tree.
 */
export type Undoable =
  | { kind: "move"; from: string; to: string; folder: boolean }
  | { kind: "copy"; source: string; path: string; folder: boolean }
  | {
      kind: "delete";
      path: string;
      id: string;
      folder: boolean;
      fromNote?: boolean;
    }
  /** Changes made together, to several picked rows: taken back as one. */
  | { kind: "batch"; changes: Undoable[] };

/** How many changes "undo" and "redo" each keep, the latest first. */
export const UNDO_LIMIT = 50;

/** The changes to take back and to make again, the latest last in each. */
export interface TreeHistory {
  undo: readonly Undoable[];
  redo: readonly Undoable[];
}

export const EMPTY_HISTORY: TreeHistory = { undo: [], redo: [] };

/** A new change: it can be taken back, and what was taken back is gone. */
export function withChange(
  history: TreeHistory,
  change: Undoable,
): TreeHistory {
  return { undo: [...history.undo, change].slice(-UNDO_LIMIT), redo: [] };
}

/**
 * The last change of `direction`, taken off it, or `null` when there is
 * none. It is taken off before it is tried: a change that cannot be made,
 * as one whose entry was moved or deleted since, must not stand in the
 * way of the ones before it.
 */
export function takeLast(
  history: TreeHistory,
  direction: "undo" | "redo",
): { change: Undoable; history: TreeHistory } | null {
  const change = history[direction].at(-1);
  if (change === undefined) return null;
  return {
    change,
    history: { ...history, [direction]: history[direction].slice(0, -1) },
  };
}

/** `change` made in `direction`: it goes on the other side, to be reversed. */
export function withDone(
  history: TreeHistory,
  direction: "undo" | "redo",
  change: Undoable,
): TreeHistory {
  const other = direction === "undo" ? "redo" : "undo";
  return {
    ...history,
    [other]: [...history[other], change].slice(-UNDO_LIMIT),
  };
}

/** Whether "undo" would bring back a note deleted from its own menu. */
export function undoesNoteDeletion({ undo }: TreeHistory): boolean {
  const last = undo.at(-1);
  return last?.kind === "delete" && last.fromNote === true;
}

/**
 * The undo and redo of the file tree: the history in a ref, so the steps
 * of a change in progress see the latest, and whether each can be done,
 * as state for the menu.
 */
export function useTreeHistory() {
  const history = useRef<TreeHistory>(EMPTY_HISTORY);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const set = useCallback((next: TreeHistory) => {
    history.current = next;
    setCanUndo(next.undo.length > 0);
    setCanRedo(next.redo.length > 0);
  }, []);
  return {
    canUndo,
    canRedo,
    /** Keeps a new change, to be taken back. */
    remember: (change: Undoable) => set(withChange(history.current, change)),
    /** `undoesNoteDeletion`, as it is now. */
    undoesNoteDeletion: () => undoesNoteDeletion(history.current),
    /** Takes off the last change of `direction`, to be tried. */
    take: (direction: "undo" | "redo") => {
      const taken = takeLast(history.current, direction);
      if (taken === null) return null;
      set(taken.history);
      return taken.change;
    },
    /** Keeps a change made in `direction`, to be reversed. */
    done: (direction: "undo" | "redo", change: Undoable) =>
      set(withDone(history.current, direction, change)),
  };
}
