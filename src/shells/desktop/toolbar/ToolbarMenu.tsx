import { useT } from "../../../features/i18n/i18n";
import { RestoreIcon } from "../../../ui/icons";
import {
  MenuCheckboxItem,
  MenuCheckboxMark,
  MenuItem,
  MenuItemBody,
  MenuPanel,
  MenuSeparator,
} from "../../../ui/menu";
import type { ToolbarItem } from "./toolbar-item";

/**
 * The menu of the right button on the buttons at the top of the toolbar:
 * shows or hides each of them, and puts them back in their usual order.
 * Mount it inside the `ContextMenu.Root` of what it opens on.
 */
export function ToolbarMenu({
  items,
  hidden,
  onShowItem,
  reordered,
  onResetOrder,
}: {
  items: readonly ToolbarItem[];
  hidden: ReadonlySet<string>;
  onShowItem: (id: string, shown: boolean) => void;
  reordered: boolean;
  onResetOrder: () => void;
}) {
  const t = useT();
  return (
    <MenuPanel>
      {items.map((item) => (
        <MenuCheckboxItem
          key={item.id}
          checked={!hidden.has(item.id)}
          onCheckedChange={(checked) => onShowItem(item.id, checked)}
        >
          <MenuCheckboxMark />
          <MenuItemBody icon={item.icon}>{item.label}</MenuItemBody>
        </MenuCheckboxItem>
      ))}
      <MenuSeparator />
      <MenuItem
        disabled={!reordered}
        className="data-disabled:text-fg data-disabled:opacity-40"
        onClick={onResetOrder}
      >
        {/* As far in as the names above, past their checks. */}
        <span className="size-4 shrink-0" />
        <MenuItemBody icon={RestoreIcon}>
          {t("toolbar.resetOrder")}
        </MenuItemBody>
      </MenuItem>
    </MenuPanel>
  );
}
