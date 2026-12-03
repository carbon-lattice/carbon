import type { TreeNode } from "@carbon-lattice/core";
import { keys } from "../commands/commands";
import { useT } from "../i18n/i18n";
import {
  BookmarkIcon,
  CopyIcon,
  CutIcon,
  FileManagerIcon,
  MoveAcrossIcon,
  MoveToRootIcon,
  NewFolderIcon,
  NewNoteIcon,
  NewTabIcon,
  PasteIcon,
  RedoIcon,
  RenameIcon,
  SplitDownIcon,
  SplitRightIcon,
  TrashIcon,
  UndoIcon,
} from "../../ui/icons";
import {
  MenuItem,
  MenuItemBody,
  MenuPanel,
  MenuSeparator,
} from "../../ui/menu";

export interface TreeMenuProps {
  /** The row it was opened on, or `null` for the root. */
  target: TreeNode | null;
  /**
   * How many rows it acts on: more than one when it was opened on one of
   * the rows picked with Shift. Then a row alone has nothing to offer:
   * no new tab, no bookmark, no rename.
   */
  count: number;
  finalFocus: () => HTMLElement | false | null;
  /**
   * Offered for a row that opens in a tab, a note or an image: in a new
   * tab, or in a new pane of the tab shown, at the right or below.
   */
  onOpen?: (target: "newTab" | "splitRight" | "splitDown") => void;
  onNewNote: () => void;
  onNewFolder: () => void;
  onRename: () => void;
  onDelete: () => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  /** Whether there is something to paste into the folder of the row. */
  canPaste: boolean;
  onUndo: () => void;
  /** Whether there is a move, rename or copy to take back. */
  canUndo: boolean;
  onRedo: () => void;
  /** Whether there is a change taken back to make again. */
  canRedo: boolean;
  /** Offered for a row in a folder, not for one at the root already. */
  onMoveToRoot?: () => void;
  moveToRootLabel: string;
  /** Whether the row is a bookmark, and a way to change it; for notes. */
  bookmark?: { on: boolean; toggle: () => void };
  /** Moves a row to the other tree: to the drafts, or out of them. */
  onMoveAcross: () => void;
  moveAcrossLabel: string;
  /** Offered when the system file manager can be opened. */
  onShowInFileManager?: () => void;
}

/**
 * The menu of the right button: new things in the folder of the row, or
 * at the root; cut, copy and paste; moving a row to the root and showing
 * it in the file manager of the system; renaming and deleting a row.
 */
export function TreeMenu({
  target,
  count,
  finalFocus,
  onOpen,
  onNewNote,
  onNewFolder,
  onRename,
  onDelete,
  onCut,
  onCopy,
  onPaste,
  canPaste,
  onUndo,
  canUndo,
  onRedo,
  canRedo,
  onMoveToRoot,
  moveToRootLabel,
  bookmark,
  onMoveAcross,
  moveAcrossLabel,
  onShowInFileManager,
}: TreeMenuProps) {
  const t = useT();
  return (
    <MenuPanel popup={{ finalFocus }} className="min-w-64">
      {count > 1 && (
        <>
          <div className="flex h-7 items-center px-2 text-small text-muted select-none">
            {t("tree.pickedCount", { count })}
          </div>
          <MenuSeparator />
        </>
      )}
      {onOpen !== undefined && (
        <>
          <MenuItem onClick={() => onOpen("newTab")}>
            <MenuItemBody icon={NewTabIcon}>
              {t("tree.openInNewTab")}
            </MenuItemBody>
          </MenuItem>
          <MenuItem onClick={() => onOpen("splitRight")}>
            <MenuItemBody icon={SplitRightIcon}>
              {t("tree.openToRight")}
            </MenuItemBody>
          </MenuItem>
          <MenuItem onClick={() => onOpen("splitDown")}>
            <MenuItemBody icon={SplitDownIcon}>
              {t("tree.openBelow")}
            </MenuItemBody>
          </MenuItem>
          <MenuSeparator />
        </>
      )}
      <MenuItem onClick={onNewNote}>
        <MenuItemBody icon={NewNoteIcon}>{t("tree.newNote")}</MenuItemBody>
      </MenuItem>
      <MenuItem onClick={onNewFolder}>
        <MenuItemBody icon={NewFolderIcon}>{t("tree.newFolder")}</MenuItemBody>
      </MenuItem>
      <MenuSeparator />
      {target !== null && (
        <>
          <MenuItem onClick={onCut}>
            <MenuItemBody icon={CutIcon} keys={keys("Mod+X")}>
              {t("tree.cut")}
            </MenuItemBody>
          </MenuItem>
          <MenuItem onClick={onCopy}>
            <MenuItemBody icon={CopyIcon} keys={keys("Mod+C")}>
              {t("tree.copy")}
            </MenuItemBody>
          </MenuItem>
        </>
      )}
      <MenuItem disabled={!canPaste} onClick={onPaste}>
        <MenuItemBody icon={PasteIcon} keys={keys("Mod+V")}>
          {t("tree.paste")}
        </MenuItemBody>
      </MenuItem>
      <MenuItem disabled={!canUndo} onClick={onUndo}>
        <MenuItemBody icon={UndoIcon} keys={keys("Mod+Z")}>
          {t("tree.undo")}
        </MenuItemBody>
      </MenuItem>
      <MenuItem disabled={!canRedo} onClick={onRedo}>
        <MenuItemBody icon={RedoIcon} keys={keys("Mod+Shift+Z")}>
          {t("tree.redo")}
        </MenuItemBody>
      </MenuItem>
      {(target !== null || onShowInFileManager !== undefined) && (
        <MenuSeparator />
      )}
      {target !== null && bookmark !== undefined && (
        <MenuItem onClick={bookmark.toggle}>
          <MenuItemBody icon={BookmarkIcon}>
            {t(bookmark.on ? "bookmarks.remove" : "bookmarks.add")}
          </MenuItemBody>
        </MenuItem>
      )}
      {target !== null && onMoveToRoot !== undefined && (
        <MenuItem onClick={onMoveToRoot}>
          <MenuItemBody icon={MoveToRootIcon}>{moveToRootLabel}</MenuItemBody>
        </MenuItem>
      )}
      {target !== null && (
        <MenuItem onClick={onMoveAcross}>
          <MenuItemBody icon={MoveAcrossIcon}>{moveAcrossLabel}</MenuItemBody>
        </MenuItem>
      )}
      {onShowInFileManager !== undefined && (
        <MenuItem onClick={onShowInFileManager}>
          <MenuItemBody icon={FileManagerIcon}>
            {t("tree.showInFileManager")}
          </MenuItemBody>
        </MenuItem>
      )}
      {target !== null && (
        <>
          <MenuSeparator />
          {count === 1 && (
            <MenuItem onClick={onRename}>
              <MenuItemBody icon={RenameIcon} keys="F2">
                {t("tree.rename")}
              </MenuItemBody>
            </MenuItem>
          )}
          <MenuItem className="text-danger" onClick={onDelete}>
            <MenuItemBody icon={TrashIcon} keys="Del">
              {t("tree.delete")}
            </MenuItemBody>
          </MenuItem>
        </>
      )}
    </MenuPanel>
  );
}
