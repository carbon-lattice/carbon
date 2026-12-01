import { useT } from "../../../features/i18n/i18n";
import { PanelIcon } from "../../../ui/icons";
import { Tooltip } from "../../../ui/Tooltip";

const LABELS = {
  left: { show: "panels.showLeft", hide: "panels.hideLeft" },
  right: { show: "panels.showRight", hide: "panels.hideRight" },
} as const;

interface PanelToggleProps {
  /** The panel at the left or the right. */
  side: "left" | "right";
  open: boolean;
  /** The keys that do the same, as the user reads them, if any. */
  shortcut?: string;
  onToggle: () => void;
}

/**
 * The button that shows or hides the panel at one side: a window with that
 * side drawn as a column, filled while the panel is open. The toolbar has
 * none: it is shown or hidden from the settings, the command palette or
 * its shortcut.
 */
export function PanelToggle({
  side,
  open,
  shortcut,
  onToggle,
}: PanelToggleProps) {
  const t = useT();
  const label = t(LABELS[side][open ? "hide" : "show"]);
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={open}
        // As tall as the top row, as the window buttons beside it.
        // The whole height of the row takes the click; only a rounded square
        // around the icon lights up.
        className="group flex h-full w-10 shrink-0 items-center justify-center text-muted outline-none hover:text-fg"
        onClick={onToggle}
      >
        <span className="flex size-8 items-center justify-center rounded-md transition-colors duration-100 group-hover:bg-selected group-focus-visible:ring-1 group-focus-visible:ring-line-strong">
          <PanelIcon side={side} open={open} className="size-5" />
        </span>
      </button>
    </Tooltip>
  );
}
