import { useState, type DragEvent } from "react";
import { draggedTab, useDraggedTab } from "../../features/workspace/tab-drag";
import type {
  Edge,
  PaneInfo,
  TabDrop,
} from "../../features/workspace/workspace";

/** Where on a pane a tab would fall: into it, or at one of its sides. */
type Zone = Edge | "center";

interface PaneDropZoneProps {
  pane: PaneInfo;
  /** A tab was dropped on the pane. */
  onDrop: (tab: number, to: TabDrop) => void;
}

/**
 * Over the note of a pane while a tab is dragged: the tab dropped in the
 * middle goes into the pane's row of tabs, and dropped near a side makes
 * a new pane at that side, half of this one, as the shade shows.
 * It covers the editor meanwhile, which would take the drop as text.
 */
export function PaneDropZone({ pane, onDrop }: PaneDropZoneProps) {
  const dragging = useDraggedTab();
  const [zone, setZone] = useState<Zone | null>(null);
  if (dragging === null) {
    if (zone !== null) setZone(null);
    return null;
  }

  /** The zone under the pointer, `null` where the drop changes nothing. */
  function zoneAt(event: DragEvent<HTMLDivElement>): Zone | null {
    const tab = draggedTab();
    if (tab === null) return null;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    // The nearest side, if near enough: a quarter of the pane.
    const sides: [Edge, number][] = [
      ["left", x],
      ["right", 1 - x],
      ["top", y],
      ["bottom", 1 - y],
    ];
    const [edge, distance] = sides.reduce((a, b) => (b[1] < a[1] ? b : a));
    const own = pane.tabs.some((t) => t.id === tab);
    if (distance < 0.25) {
      // Its only tab beside itself: the pane as it was.
      return own && pane.tabs.length === 1 ? null : edge;
    }
    return own ? null : "center";
  }

  return (
    <div
      className="absolute inset-0 z-20"
      onDragOver={(event) => {
        const next = zoneAt(event);
        setZone(next);
        if (next === null) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setZone(null);
        }
      }}
      onDrop={(event) => {
        const tab = draggedTab();
        const at = zoneAt(event);
        setZone(null);
        if (tab === null || at === null) return;
        event.preventDefault();
        onDrop(
          tab,
          at === "center" ? { pane: pane.id } : { pane: pane.id, edge: at },
        );
      }}
    >
      {zone !== null && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute rounded-md border-2 border-link/60 bg-link/10 ${SHADE[zone]}`}
        />
      )}
    </div>
  );
}

/** The part of the pane the shade covers for each zone. */
const SHADE: Record<Zone, string> = {
  center: "inset-1",
  left: "inset-y-1 left-1 w-[calc(50%-0.25rem)]",
  right: "inset-y-1 right-1 w-[calc(50%-0.25rem)]",
  top: "inset-x-1 top-1 h-[calc(50%-0.25rem)]",
  bottom: "inset-x-1 bottom-1 h-[calc(50%-0.25rem)]",
};
