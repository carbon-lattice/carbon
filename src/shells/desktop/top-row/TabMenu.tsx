import { useT } from "../../../features/i18n/i18n";
import type { SplitDirection } from "../../../features/workspace/workspace";
import { CloseTabIcon, SplitDownIcon, SplitRightIcon } from "../../../ui/icons";
import {
  MenuItem,
  MenuItemBody,
  MenuPanel,
  MenuSeparator,
} from "../../../ui/menu";

/**
 * The menu of the right button on a tab: split the note of the tab right
 * or down, or close the tab. Mount it inside the `ContextMenu.Root` of
 * the tab.
 */
export function TabMenu({
  onSplit,
  onClose,
}: {
  onSplit: (direction: SplitDirection) => void;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <MenuPanel className="min-w-44">
      <MenuItem onClick={() => onSplit("row")}>
        <MenuItemBody icon={SplitRightIcon}>
          {t("workspace.splitRight")}
        </MenuItemBody>
      </MenuItem>
      <MenuItem onClick={() => onSplit("column")}>
        <MenuItemBody icon={SplitDownIcon}>
          {t("workspace.splitDown")}
        </MenuItemBody>
      </MenuItem>
      <MenuSeparator />
      <MenuItem onClick={onClose}>
        <MenuItemBody icon={CloseTabIcon}>
          {t("workspace.closeTab")}
        </MenuItemBody>
      </MenuItem>
    </MenuPanel>
  );
}
