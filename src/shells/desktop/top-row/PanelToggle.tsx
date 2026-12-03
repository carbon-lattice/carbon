import { useT } from "../../../features/i18n/i18n";
import {
  PanelIcon,
  type IconComponent,
  type IconProps,
} from "../../../ui/icons";
import { Tooltip } from "../../../ui/Tooltip";
import { TopRowButton } from "../../../ui/TopRowButton";

const LABELS = {
  left: { show: "panels.showLeft", hide: "panels.hideLeft" },
  right: { show: "panels.showRight", hide: "panels.hideRight" },
} as const;

/** The icon of each panel, open and shut. */
const PANEL_ICONS = {
  left: {
    open: (props: IconProps) => <PanelIcon side="left" open {...props} />,
    shut: (props: IconProps) => (
      <PanelIcon side="left" open={false} {...props} />
    ),
  },
  right: {
    open: (props: IconProps) => <PanelIcon side="right" open {...props} />,
    shut: (props: IconProps) => (
      <PanelIcon side="right" open={false} {...props} />
    ),
  },
} satisfies Record<string, Record<string, IconComponent>>;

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
 * side drawn as a column, filled while the panel is open, and lit then as
 * the buttons of the toolbar are for their view. The toolbar has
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
      <TopRowButton
        label={label}
        icon={PANEL_ICONS[side][open ? "open" : "shut"]}
        pressed={open}
        aria-pressed={open}
        onClick={onToggle}
      />
    </Tooltip>
  );
}
