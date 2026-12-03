import type { ReactNode } from "react";
import { Shortcut } from "../Shortcut";
import type { IconComponent } from "../icons";

/**
 * What a menu item shows: its icon, its text, and at the right its keys,
 * if it has any. The icon takes the colour of the text, so it is faint
 * when the item is off and red for a delete.
 */
export function MenuItemBody({
  icon: ItemIcon,
  keys,
  children,
}: {
  icon?: IconComponent;
  /** The shortcut, as "Ctrl+C". */
  keys?: string;
  children: ReactNode;
}) {
  return (
    <>
      {ItemIcon !== undefined && (
        <ItemIcon className="size-4 shrink-0 opacity-80" />
      )}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {keys !== undefined && (
        <span className="ml-4">
          <Shortcut text={keys} />
        </span>
      )}
    </>
  );
}
