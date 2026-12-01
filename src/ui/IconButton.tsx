import type { ComponentProps } from "react";
import { toolButton } from "./button-styles";
import type { IconComponent } from "./icons";
import { Tooltip } from "./Tooltip";

interface IconButtonProps extends Omit<ComponentProps<"button">, "children"> {
  /** What it does: its tooltip and its name for screen readers. */
  label: string;
  icon: IconComponent;
  /** The size of the icon. */
  iconClassName?: string;
  /** The keys that do the same, shown in the tooltip. */
  shortcut?: string;
  /** Where the tooltip shows. */
  side?: ComponentProps<typeof Tooltip>["side"];
}

/**
 * A square button with an icon and a tooltip that names it, as those of
 * the row at the top of a view of the sidebar. It takes the props of a
 * `<button>`, so a menu trigger can render it.
 */
export function IconButton({
  label,
  icon: ButtonIcon,
  iconClassName = "size-4.5",
  shortcut,
  side,
  className = toolButton,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip label={label} shortcut={shortcut} side={side}>
      <button type="button" aria-label={label} className={className} {...props}>
        <ButtonIcon className={iconClassName} />
      </button>
    </Tooltip>
  );
}
