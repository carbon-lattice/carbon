import { useState, type DragEvent } from "react";
import {
  draggedItem,
  useDraggedItem,
  type DraggedItem,
} from "../../../features/workspace/workspace-drag";
import type { Edge } from "../../../features/workspace/workspace";

interface PaneDropZoneProps {
  /** The pane, by its id. */
  pane: number;
  /** The tab shown, by its id: dropped on its own panes, it changes nothing. */
  tab: number;
  /** A tab or a pane was dropped at side `edge` of the pane. */
  onDrop: (item: DraggedItem, edge: Edge) => void;
}

/**
 * Over the note of a pane while a tab or a pane is dragged: dropped, it
 * makes a new pane at the side of this one nearest the pointer, half of
 * it, as the shade shows; a tab brings all its panes. It covers the
 * editor meanwhile, which would take the drop as text.
 */
export function PaneDropZone({ pane, tab, onDrop }: PaneDropZoneProps) {
  const dragging = useDraggedItem();
  const [edge, setEdge] = useState<Edge | null>(null);
  if (dragging === null) {
    if (edge !== null) setEdge(null);
    return null;
  }

  /** The side under the pointer, `null` where the drop changes nothing. */
  function edgeAt(event: DragEvent<HTMLDivElement>): Edge | null {
    const item = draggedItem();
    if (
      item === null ||
      (item.kind === "pane" && item.id === pane) ||
      (item.kind === "tab" && item.id === tab)
    ) {
      return null;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    const sides: [Edge, number][] = [
      ["left", x],
      ["right", 1 - x],
      ["top", y],
      ["bottom", 1 - y],
    ];
    return sides.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
  }

  return (
    <div
      className="absolute inset-0 z-20"
      onDragOver={(event) => {
        const next = edgeAt(event);
        setEdge(next);
        if (next === null) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setEdge(null);
        }
      }}
      onDrop={(event) => {
        const item = draggedItem();
        const at = edgeAt(event);
        setEdge(null);
        if (item === null || at === null) return;
        event.preventDefault();
        onDrop(item, at);
      }}
    >
      {edge !== null && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-md border-2 border-link/60 bg-link/10 ${SHADE[edge]}`}
        />
      )}
    </div>
  );
}

/** The half of the pane the shade covers for each side. */
const SHADE: Record<Edge, string> = {
  left: "inset-y-1 left-1 w-[calc(50%-0.25rem)]",
  right: "inset-y-1 right-1 w-[calc(50%-0.25rem)]",
  top: "inset-x-1 top-1 h-[calc(50%-0.25rem)]",
  bottom: "inset-x-1 bottom-1 h-[calc(50%-0.25rem)]",
};
