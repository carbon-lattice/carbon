import type { ReactNode } from "react";
import { useSpecialItems } from "./special-context";
import { Shortcut } from "../Shortcut";
import type { IconComponent } from "../icons";

/**
 * What a menu item shows: its icon, its text, and at the right its keys,
 * if it has any. The icon takes the colour of the text, so it is faint
 * when the item is off and red for a delete; in the accent color among `SpecialItems`,
 * but faint when off and red for a delete all the same.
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
  const special = useSpecialItems();
  return (
    <>
      {ItemIcon !== undefined && (
        <ItemIcon
          className={
            special
              ? "size-4 shrink-0 text-special in-data-disabled:text-faint in-[.text-danger]:text-danger"
              : "size-4 shrink-0 opacity-80"
          }
        />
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
