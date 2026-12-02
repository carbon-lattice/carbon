import { ContextMenu } from "@base-ui/react/context-menu";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { RenameIcon } from "../../ui/icons";
import { MenuItem, MenuItemBody, MenuPanel } from "../../ui/menu";

/**
 * A list whose rows can be renamed from the menu of the right button, as
 * the tags and the properties: each row has `data-key` set to its name,
 * and the menu over a row offers "Rename" (F2), which starts the rename
 * once the menu is shut and gives up the focus, or the name field would
 * lose it at once. Elsewhere in the list the menu does not open.
 */
export function RenameContextMenu({
  label,
  onRename,
  className,
  children,
}: {
  /** The label of the item, as "Rename tag". */
  label: string;
  onRename: (key: string) => void;
  /** The classes of the list, which the menu opens over. */
  className: string;
  children: ReactNode;
}) {
  /** The row the menu is for. */
  const [menuKey, setMenuKey] = useState<string | null>(null);
  /** Rename from the menu, started once the menu is shut. */
  const pendingRename = useRef<string | null>(null);

  function onContextMenu(event: MouseEvent<HTMLDivElement>) {
    const row =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-key]")
        : null;
    setMenuKey(row?.dataset.key ?? null);
    pendingRename.current = null;
  }

  return (
    <ContextMenu.Root
      onOpenChangeComplete={(open) => {
        const key = pendingRename.current;
        pendingRename.current = null;
        if (!open && key !== null) setTimeout(() => onRename(key), 0);
      }}
    >
      <ContextMenu.Trigger className={className} onContextMenu={onContextMenu}>
        {children}
      </ContextMenu.Trigger>
      {menuKey !== null && (
        <MenuPanel
          popup={{ finalFocus: () => pendingRename.current === null }}
          className="min-w-44"
        >
          <MenuItem
            onClick={() => {
              pendingRename.current = menuKey;
            }}
          >
            <MenuItemBody icon={RenameIcon} keys="F2">
              {label}
            </MenuItemBody>
          </MenuItem>
        </MenuPanel>
      )}
    </ContextMenu.Root>
  );
}
