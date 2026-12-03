import { useRef } from "react";
import { fadeMask, useScrollFade } from "../../../ui/use-scroll-fade";
import { ToolbarButton } from "./ToolbarButton";
import type { ToolbarItem } from "./toolbar-item";
import { useSortableColumn } from "./use-sortable-column";

/**
 * The buttons at the top of the toolbar: in a column that can be put in
 * another order by dragging or by Alt+Up and Alt+Down
 * (`useSortableColumn`). In a window too low for all of them they scroll,
 * with no scroll bar, and fade out at an edge more lie beyond.
 */
export function SortableGroup({
  items,
  onMove,
}: {
  items: readonly ToolbarItem[];
  onMove: (id: string, to: number) => void;
}) {
  const group = useRef<HTMLDivElement>(null);
  const fade = useScrollFade(group);
  const { move, dragging, styleOf, columnHandlers, itemHandlers } =
    useSortableColumn(group, items, onMove);

  return (
    <div
      ref={group}
      className={`flex min-h-0 shrink flex-col overflow-y-auto py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
        dragging ? "cursor-grabbing" : ""
      }`}
      style={fadeMask(fade)}
      {...columnHandlers}
    >
      {items.map((item, index) => (
        <div
          key={item.id}
          data-sort-item={item.id}
          style={styleOf(index)}
          {...itemHandlers(item.id, index)}
        >
          <ToolbarButton
            item={item}
            tooltip={move === null}
            lifted={move?.id === item.id}
          />
        </div>
      ))}
    </div>
  );
}
