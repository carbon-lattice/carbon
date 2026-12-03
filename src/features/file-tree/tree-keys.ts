import { type KeyboardEvent } from "react";
import { shortcutLetter } from "../workspace/shortcut-letter";
import type { FileTree } from "./use-file-tree";

/**
 * The keys of a file tree with the focus: the arrows move and open, Enter
 * opens, F2 renames, Delete deletes, and the shortcuts of cut, copy,
 * paste, undo and redo. Keys typed into a name field are left to it.
 */
export function handleTreeKey(
  event: KeyboardEvent<HTMLDivElement>,
  tree: FileTree,
): void {
  // Keys typed into a name field belong to the field.
  if (event.target !== event.currentTarget) return;
  const command = event.ctrlKey || event.metaKey;
  const row = tree.rows[tree.selectedIndex];
  if (event.key === "ArrowDown") tree.step(1, event.shiftKey);
  else if (event.key === "ArrowUp") tree.step(-1, event.shiftKey);
  else if (event.key === "ArrowRight") tree.expandOrEnter();
  else if (event.key === "ArrowLeft") tree.collapseOrLeave();
  else if (event.key === "Enter" && row?.kind === "node") {
    tree.activate(row.node, command);
  } else if (event.key === "F2") tree.startRename();
  else if (event.key === "Delete") tree.remove();
  else if (command && shortcutLetter(event) === "x") tree.cutSelected();
  else if (command && shortcutLetter(event) === "c") tree.copySelected();
  else if (command && shortcutLetter(event) === "z") {
    if (event.shiftKey) tree.redo();
    else tree.undo();
  } else if (command && shortcutLetter(event) === "y") tree.redo();
  else if (command && shortcutLetter(event) === "v") tree.paste();
  else if (event.key === "Escape") tree.cancelCut();
  else return;
  event.preventDefault();
}
