import { useState, type DragEvent } from "react";
import type { FileTree } from "./use-file-tree";

/**
 * Rows of a tree dragged onto a folder: what is being dragged, the folder
 * a drop would go to, and the handlers that make a folder a place to drop.
 */
export function useTreeDrag(tree: FileTree) {
  /** The rows being dragged: the one pressed, or the picked ones with it. */
  const [dragging, setDragging] = useState<readonly string[] | null>(null);
  /** The folder a drop would go to; `tree.root` is the root of the tree. */
  const [dropFolder, setDropFolder] = useState<string | null>(null);
  function endDrag() {
    setDragging(null);
    setDropFolder(null);
  }

  /** Handlers that make `folder` a place to drop what is being dragged. */
  function dropZone(folder: string) {
    return {
      onDragOver(event: DragEvent) {
        if (dragging === null) return;
        // The innermost zone decides; the tree behind it is the vault root.
        event.stopPropagation();
        if (tree.canMove(dragging, folder)) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDropFolder(folder);
        } else setDropFolder(null);
      },
      onDrop(event: DragEvent) {
        event.stopPropagation();
        event.preventDefault();
        if (dragging !== null) tree.move(dragging, folder);
        endDrag();
      },
    };
  }

  return {
    dragging,
    setDragging,
    dropFolder,
    setDropFolder,
    endDrag,
    dropZone,
  };
}
