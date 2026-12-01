import type { ReactNode } from "react";
import { ToolbarIconButton } from "../../../ui/ToolbarIconButton";
import { Tooltip } from "../../../ui/Tooltip";
import type { ToolbarItem } from "./toolbar-item";

/** A group of buttons of the toolbar, one above the other. */
export function ToolbarGroup({
  items,
  start,
  end,
  className = "",
}: {
  items: readonly ToolbarItem[];
  /** What stands before the buttons, such as one that opens a popup. */
  start?: ReactNode;
  /** What stands after them, such as a button with a menu. */
  end?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex shrink-0 flex-col py-1.5 ${className}`}>
      {start}
      {items.map((item) => (
        <ToolbarButton key={item.id} item={item} />
      ))}
      {end}
    </div>
  );
}

/** A button of the toolbar that runs its item, with its tooltip. */
export function ToolbarButton({
  item: { label, shortcut, pressed, icon, run },
  tooltip = true,
  lifted = false,
}: {
  item: ToolbarItem;
  /** Shown on hover; not while a button is dragged. */
  tooltip?: boolean;
  /** Lit as on hover: dragged, or sliding to its new place. */
  lifted?: boolean;
}) {
  return (
    <Tooltip label={label} shortcut={shortcut} side="right" disabled={!tooltip}>
      <ToolbarIconButton
        label={label}
        pressed={pressed}
        lifted={lifted}
        icon={icon}
        aria-pressed={pressed}
        onClick={run}
      />
    </Tooltip>
  );
}
