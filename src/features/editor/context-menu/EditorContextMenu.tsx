import { ContextMenu } from "@base-ui/react/context-menu";
import type { EditorView } from "@codemirror/view";
import type { ReactNode } from "react";
import { useT } from "../../i18n/i18n";
import { useShortcutLabel } from "../../shortcuts/shortcuts";
import { CloseTabIcon } from "../../../ui/icons";
import {
  MenuItem,
  MenuItemBody,
  MenuPanel,
  MenuSeparator,
} from "../../../ui/menu";
import { scrollParentOf } from "../glide";
import { heldTableFocus } from "../table/live-preview-table";
import type { NoteName } from "../MarkdownEditor";
import { EditItems } from "./EditItems";
import { NoteLookItems } from "./NoteLookItems";
import {
  CodeItems,
  HeadingItems,
  ImageItems,
  TableItems,
  WebLinkItems,
} from "./TargetItems";
import { useEditorMenu } from "./use-editor-menu";

interface EditorContextMenuProps {
  /** The editor the menu acts on, once it is made. */
  view: () => EditorView | null;
  /** Read only: nothing can be cut or pasted. */
  readOnly: boolean;
  /** The path of the note, to remember which of its tables are wide. */
  notePath?: string;
  /** Closes the tab of the note; without it, the menu has no "Close tab". */
  onCloseTab?: () => void;
  /**
   * The name of the note: on its first heading the menu gives the note
   * the heading as its name, or the heading the name.
   */
  title?: NoteName;
  /** The editor, which the right button opens the menu over. */
  children: ReactNode;
}

/**
 * The menu of the right button in a note. First what depends on where it
 * was opened (`TargetItems`): the first heading, a web link or an email
 * address, a drawn image, a table, code. Then the text (`EditItems`), the
 * look of notes (`NoteLookItems`) and closing the tab. It takes the place
 * of the menu of the WebView, which the app shuts (`useContextMenuGuard`).
 * What it was opened on and what its items do is in `useEditorMenu`.
 */
export function EditorContextMenu({
  view,
  readOnly,
  notePath,
  onCloseTab,
  title,
  children,
}: EditorContextMenuProps) {
  const t = useT();
  const menu = useEditorMenu({ view, readOnly, title });
  const closeTabShortcut = useShortcutLabel("workspace.closeTab");

  return (
    <ContextMenu.Root
      onOpenChange={menu.onOpenChange}
      onOpenChangeComplete={menu.onOpenChangeComplete}
    >
      <ContextMenu.Trigger
        className="flex flex-1 flex-col"
        onContextMenuCapture={menu.onContextMenuCapture}
      >
        {children}
      </ContextMenu.Trigger>
      <MenuPanel
        popup={{
          // Back to the text, where the cursor is; to read, to the scroll
          // of the note, so the keys scroll it.
          finalFocus: () => {
            const editor = view();
            if (editor === null) return false;
            // To the selected cells of a table, so the keys act on them.
            const table = heldTableFocus();
            if (table !== null) return table;
            if (!readOnly) return editor.contentDOM;
            return scrollParentOf(editor.dom) ?? false;
          },
        }}
      >
        {title !== undefined && !readOnly && (
          <HeadingItems menu={menu} title={title} />
        )}
        <WebLinkItems menu={menu} />
        <ImageItems menu={menu} />
        <TableItems menu={menu} readOnly={readOnly} notePath={notePath} />
        <CodeItems menu={menu} />
        <EditItems menu={menu} readOnly={readOnly} />
        <MenuSeparator />
        <NoteLookItems />
        {onCloseTab !== undefined && (
          <>
            <MenuSeparator />
            <MenuItem onClick={onCloseTab}>
              <MenuItemBody icon={CloseTabIcon} keys={closeTabShortcut}>
                {t("workspace.closeTab")}
              </MenuItemBody>
            </MenuItem>
          </>
        )}
      </MenuPanel>
    </ContextMenu.Root>
  );
}
