import { useEffect, useRef } from "react";
import { openDialogId } from "../../ui/dialog/open-dialog";
import { ownsKeys } from "../shortcuts/use-command-shortcuts";
import { shortcutLetter } from "../workspace/shortcut-letter";
import type { FileTree } from "./use-file-tree";

/**
 * Ctrl+Z brings back a note deleted from its own menu with the focus
 * outside the tree too: the note shown next has it then, or nothing. Not
 * in a text or a field, whose own undo the keys are, and only while the
 * deletion is the last change of the tree: an older move of a file is not
 * taken back where it is not seen.
 */
export function useUndoNoteDeletion(tree: FileTree): void {
  const latest = useRef(tree.undoNoteDeletion);
  useEffect(() => {
    latest.current = tree.undoNoteDeletion;
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // Taken already: by a tree with the focus, or by the other tree.
      if (event.defaultPrevented || openDialogId() !== null) return;
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) {
        return;
      }
      if (shortcutLetter(event) !== "z") return;
      if (event.target instanceof Element && ownsKeys(event.target)) return;
      if (latest.current()) event.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
