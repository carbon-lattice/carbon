import { useT } from "../../i18n/i18n";
import { useShortcutLabel } from "../../shortcuts/shortcuts";
import type { SplitDirection } from "../../workspace/workspace";
import {
  CloseTabIcon,
  NewTabIcon,
  SplitDownIcon,
  SplitRightIcon,
} from "../../../ui/icons";
import { MenuItem, MenuItemBody, MenuSeparator } from "../../../ui/menu";

/** What the menu of a note can do with the pane and the tab it is in. */
export interface PaneActions {
  /**
   * Opens the note in a new pane at the right or below; without it, the
   * menu has no "Split right" and "Split down".
   */
  onSplit?: (direction: SplitDirection) => void;
  /** Closes the pane of the note, in a split tab: "Close pane" in place of "Close tab". */
  onClosePane?: () => void;
  /** Takes the pane of the note out to a tab of its own. */
  onMoveToNewTab?: () => void;
  /** Closes the tab of the note; without it, the menu has no "Close tab". */
  onCloseTab?: () => void;
}

/**
 * The items at the end of the menu of a note that act on its pane and its
 * tab: split it right or down, take it out to a tab of its own, close the
 * pane or the tab. Each is there only when its action is given.
 */
export function PaneItems({
  onSplit,
  onClosePane,
  onMoveToNewTab,
  onCloseTab,
}: PaneActions) {
  const t = useT();
  const closeTabShortcut = useShortcutLabel("workspace.closeTab");
  return (
    <>
      {(onSplit !== undefined ||
        onCloseTab !== undefined ||
        onClosePane !== undefined) && <MenuSeparator />}
      {onSplit !== undefined && (
        <>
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
        </>
      )}
      {onMoveToNewTab !== undefined && (
        <MenuItem onClick={onMoveToNewTab}>
          <MenuItemBody icon={NewTabIcon}>
            {t("workspace.moveToNewTab")}
          </MenuItemBody>
        </MenuItem>
      )}
      {onClosePane !== undefined && (
        <MenuItem onClick={onClosePane}>
          <MenuItemBody icon={CloseTabIcon} keys={closeTabShortcut}>
            {t("workspace.closePane")}
          </MenuItemBody>
        </MenuItem>
      )}
      {onCloseTab !== undefined && (
        <MenuItem onClick={onCloseTab}>
          <MenuItemBody icon={CloseTabIcon} keys={closeTabShortcut}>
            {t("workspace.closeTab")}
          </MenuItemBody>
        </MenuItem>
      )}
    </>
  );
}
