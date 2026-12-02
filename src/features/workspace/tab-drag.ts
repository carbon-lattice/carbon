import { useSyncExternalStore, type DragEvent } from "react";

/**
 * The tab being dragged, by its id, while one is: the rows of tabs and
 * the panes then take it (`TabBar`, `PaneDropZone`). Kept here rather than
 * read from the drag, which tells its data only on the drop.
 */
let dragged: number | null = null;
const listeners = new Set<() => void>();

/** What a dragged tab carries, so nothing else takes it as text. */
const TAB_TYPE = "application/x-carbon-tab";

function set(next: number | null): void {
  if (dragged === next) return;
  dragged = next;
  for (const listener of listeners) listener();
}

/** A tab starts being dragged. */
export function startTabDrag(event: DragEvent, id: number): void {
  event.dataTransfer.setData(TAB_TYPE, String(id));
  event.dataTransfer.effectAllowed = "move";
  // A moment later: the places to drop on drawn over the page as the drag
  // starts could end it at once.
  let ended = false;
  setTimeout(() => {
    if (!ended) set(id);
  });
  // The tab may be gone by the end of the drag, moved to another pane, so
  // its own `dragend` would not come: the window's does. The drop is seen
  // after the place it fell on took it, which reads the tab from here.
  const end = () => {
    ended = true;
    set(null);
    window.removeEventListener("dragend", end, true);
    window.removeEventListener("drop", end);
  };
  window.addEventListener("dragend", end, true);
  window.addEventListener("drop", end);
}

/** The id of the tab being dragged, `null` while none is. */
export function draggedTab(): number | null {
  return dragged;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** `draggedTab`, kept up to date in a component. */
export function useDraggedTab(): number | null {
  return useSyncExternalStore(subscribe, draggedTab);
}
