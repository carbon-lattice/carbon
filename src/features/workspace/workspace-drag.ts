import { useSyncExternalStore, type DragEvent } from "react";

/** What is being dragged: a tab of the row, or a pane by its header. */
export interface DraggedItem {
  kind: "tab" | "pane";
  id: number;
}

/**
 * The tab or pane being dragged, while one is: the row of tabs and the
 * panes then take it (`TabBar`, `PaneDropZone`). Kept here rather than
 * read from the drag, which tells its data only on the drop.
 */
let dragged: DraggedItem | null = null;
const listeners = new Set<() => void>();

/** What a drag carries, so nothing else takes it as text. */
const DRAG_TYPE = "application/x-carbon-workspace";

function set(next: DraggedItem | null): void {
  if (dragged === next) return;
  dragged = next;
  for (const listener of listeners) listener();
}

/** A tab or a pane starts being dragged. */
export function startDrag(event: DragEvent, item: DraggedItem): void {
  event.dataTransfer.setData(DRAG_TYPE, `${item.kind}:${item.id}`);
  event.dataTransfer.effectAllowed = "move";
  // A moment later: the places to drop on drawn over the page as the drag
  // starts could end it at once.
  let ended = false;
  setTimeout(() => {
    if (!ended) set(item);
  });
  // The element dragged may be gone by the end of the drag, moved
  // elsewhere, so its own `dragend` would not come: the window's does.
  // The drop is seen after the place it fell on took it, which reads
  // the item from here.
  const end = () => {
    ended = true;
    set(null);
    window.removeEventListener("dragend", end, true);
    window.removeEventListener("drop", end);
  };
  window.addEventListener("dragend", end, true);
  window.addEventListener("drop", end);
}

/** What is being dragged, `null` while nothing is. */
export function draggedItem(): DraggedItem | null {
  return dragged;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** `draggedItem`, kept up to date in a component. */
export function useDraggedItem(): DraggedItem | null {
  return useSyncExternalStore(subscribe, draggedItem);
}
