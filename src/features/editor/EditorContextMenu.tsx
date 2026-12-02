import { ContextMenu } from "@base-ui/react/context-menu";
import { redo, redoDepth, undo, undoDepth } from "@codemirror/commands";
import { EditorSelection } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { keys } from "../commands/commands";
import { useT, type MessageKey } from "../i18n/i18n";
import { log } from "../log/log";
import {
  inlineTitlePreference,
  lineNumbersPreference,
  noteBordersPreference,
  propertiesPreference,
  NOTE_WIDTHS,
  noteWidthPreference,
  type NoteWidth,
} from "../settings/note-style";
import { MenuItemBody } from "../ui/MenuItemBody";
import { useClipboard } from "./clipboard";
import { codeAt, type CodeAt } from "./code-at";
import { scrollParentOf } from "./glide";
import { holdSelection } from "./held-selection";
import { openEmojiPicker } from "../emoji/open-emoji-picker";
import { startCompletion } from "@codemirror/autocomplete";
import { insertLink, insertWikiLink } from "./formatting";
import { useShortcutLabel } from "../shortcuts/shortcuts";
import {
  drawnSpanAt,
  heldTableFocus,
  inDrawnTable,
  releaseDrawnTable,
  selectDrawnSpan,
} from "./live-preview-table";
import {
  spanAfter,
  tableActions,
  tableCellAtPos,
  tableChange,
  tableSize,
  type TableAction,
  type TableSpan,
} from "./table-edit";
import { pasteIntoListItem } from "./list-paste";
import { selectText } from "./live-preview-frontmatter";
import { drawnImageAt } from "./live-preview-image";
import { parseImageAlt, withImageFloat, type ImageFloat } from "./image-layout";
import { useOpenWebLink, webLinkAt, type WebLink } from "./web-link";
import {
  setWideTable,
  tableKey,
  useWideTables,
  wideTablesPreference,
} from "./wide-tables";
import type { MenuIcon } from "../ui/menu-icons";
import { firstHeading, type FirstHeading } from "./outline";
import { noteNameFromHeading } from "./heading-name";
import type { NoteName } from "./MarkdownEditor";
import type { SplitDirection } from "../workspace/workspace";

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
   * Opens the note in a new pane at the right or below; without it, the
   * menu has no "Split right" and "Split down".
   */
  onSplit?: (direction: SplitDirection) => void;
  /** Closes the pane of the note, in a split tab: "Close pane" in place of "Close tab". */
  onClosePane?: () => void;
  /** Takes the pane of the note out to a tab of its own. */
  onMoveToNewTab?: () => void;
  /**
   * The name of the note: on its first heading the menu gives the note
   * the heading as its name, or the heading the name.
   */
  title?: NoteName;
  /** The editor, which the right button opens the menu over. */
  children: ReactNode;
}

const item =
  "flex h-7 cursor-default items-center gap-2 rounded-sm px-2 outline-none select-none data-highlighted:bg-raise data-disabled:text-faint";
const separator = "mx-1 my-1 h-px bg-line";
const popup =
  "min-w-56 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none";

/** An arrow to the right, at the end of an item that opens a submenu. */
function SubmenuArrow() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-4 shrink-0 opacity-60"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 4l4 4-4 4" />
    </svg>
  );
}

/** The items of the submenus of a table, in groups split by a line. */
const TABLE_ITEMS: {
  row: [TableAction, MenuIcon][][];
  column: [TableAction, MenuIcon][][];
} = {
  row: [
    [
      ["rowAbove", "rowAbove"],
      ["rowBelow", "rowBelow"],
    ],
    [
      ["rowUp", "moveUp"],
      ["rowDown", "moveDown"],
    ],
    [
      ["rowDuplicate", "copy"],
      ["rowDelete", "delete"],
    ],
  ],
  column: [
    [
      ["columnLeft", "columnLeft"],
      ["columnRight", "columnRight"],
    ],
    [
      ["columnMoveLeft", "moveLeft"],
      ["columnMoveRight", "moveRight"],
    ],
    [
      ["columnDuplicate", "copy"],
      ["columnDelete", "delete"],
    ],
  ],
};

/** A check mark, at the right of a chosen item. */
function Check() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

/**
 * The menu of the right button in a note: undo and redo, cut, copy,
 * paste, an emoji (`EmojiPicker`) and select all, as the one of a text
 * field in other apps. On inline code or a code block it also copies
 * that code alone, without its backticks or fences, and in a block the
 * line clicked (`codeAt`).
 * On a web link or an email address it opens it in the browser or the
 * mail app, or copies it (`webLinkAt`). On a cell of a table, drawn or
 * shown as Markdown, the submenus of its row and its column add, move,
 * duplicate and delete them (`tableChange`), and it or all tables are
 * stretched to the width of the note (`wideTables`). On a drawn image,
 * the side of it the text goes round (`ImageLayout`). At the end, the look of notes:
 * the width of their content, the inline title, line numbers and the
 * borders of the note. It
 * takes the place of the menu of the WebView, which the app shuts
 * (`useContextMenuGuard`).
 */
export function EditorContextMenu({
  view,
  readOnly,
  notePath,
  onCloseTab,
  onSplit,
  onClosePane,
  onMoveToNewTab,
  title,
  children,
}: EditorContextMenuProps) {
  const t = useT();
  const clipboard = useClipboard();
  /** Whether text was selected when the menu opened. */
  const [selected, setSelected] = useState(false);
  /** The code the menu was opened on, if it was. */
  const [code, setCode] = useState<CodeAt | null>(null);
  /** The web link or email address it was opened on, if it was. */
  const [webLink, setWebLink] = useState<WebLink | null>(null);
  /** The cell of a table it was opened on, and what can be done there. */
  const [table, setTable] = useState<{
    span: TableSpan;
    actions: Record<TableAction, boolean>;
    /** What tells the table from the others of the note (`tableKey`). */
    key: string;
  } | null>(null);
  const wide = useWideTables(notePath);
  /** The drawn image it was opened on, where its alt text is. */
  const [image, setImage] = useState<{
    altFrom: number;
    altTo: number;
    alt: string;
  } | null>(null);
  /** The first heading of the note, if it was opened on it. */
  const [heading, setHeading] = useState<FirstHeading | null>(null);
  const openWebLink = useOpenWebLink();
  const width = noteWidthPreference.use();
  const inlineTitle = inlineTitlePreference.use();
  const properties = propertiesPreference.use();
  const lineNumbers = lineNumbersPreference.use();
  const borders = noteBordersPreference.use();
  /** Whether there were edits to undo and to redo then. */
  const [steps, setSteps] = useState({ undo: false, redo: false });
  /** Whether the text had the focus when the menu was asked for. */
  const focused = useRef(false);
  /** Set by "Insert emoji": the picker opens once the menu is shut. */
  const pendingEmoji = useRef(false);
  /** A link to put in once the text has the focus back. */
  const pendingLink = useRef<"note" | "web" | null>(null);
  /** A name to rename the note to once the text has the focus back. */
  const pendingRename = useRef<string | null>(null);
  const emojiShortcut = useShortcutLabel("emoji.open");
  const closeTabShortcut = useShortcutLabel("workspace.closeTab");

  function onContextMenuCapture(event: MouseEvent<HTMLDivElement>) {
    const editor = view();
    const target = event.target as HTMLElement;
    // A field of the editor, as the one of find, is not the text: no
    // menu there, nor the one of the WebView.
    if (editor === null || target.closest("input, textarea") !== null) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    focused.current = editor.hasFocus;
    // As in a text field: a press outside the selection moves the cursor
    // there, so "Paste" puts the text where the menu was opened.
    // Not on a drawn table, nor beside it: the cursor in it would show
    // its Markdown.
    const pos =
      target.closest(".cm-table-scroll") !== null
        ? null
        : editor.posAtCoords({ x: event.clientX, y: event.clientY });
    const at = pos !== null && inDrawnTable(editor.state, pos) ? null : pos;
    const { ranges } = editor.state.selection;
    const inside = ranges.some(
      (r) => !r.empty && r.from <= (at ?? -1) && (at ?? -1) <= r.to,
    );
    if (at !== null && !inside && !readOnly) {
      editor.dispatch({ selection: EditorSelection.cursor(at) });
    }
    setSelected(editor.state.selection.ranges.some((r) => !r.empty));
    const { main } = editor.state.selection;
    setCode(at === null ? null : codeAt(editor.state, at, main));
    setWebLink(at === null ? null : webLinkAt(editor.state, at));
    setImage(readOnly ? null : drawnImageAt(editor, target));
    const first = at === null ? null : firstHeading(editor.state);
    setHeading(
      first !== null && first.from <= at! && at! <= first.to ? first : null,
    );
    // The selected cells of a drawn table, if it was opened in them.
    const span =
      drawnSpanAt(editor, target) ??
      (pos === null ? null : tableCellAtPos(editor.state, pos));
    const size = span === null ? null : tableSize(editor.state, span.from);
    setTable(
      span === null || size === null
        ? null
        : {
            span,
            actions: tableActions(span, size),
            key: tableKey(editor.state.doc.lineAt(span.from).text),
          },
    );
    setSteps({
      undo: undoDepth(editor.state) > 0,
      redo: redoDepth(editor.state) > 0,
    });
  }

  /** The selected text, the ranges on lines of their own. */
  function selectedText(editor: EditorView): string {
    const { state } = editor;
    return state.selection.ranges
      .filter((r) => !r.empty)
      .map((r) => state.sliceDoc(r.from, r.to))
      .join(state.lineBreak);
  }

  function copy(cut: boolean) {
    const editor = view();
    if (editor === null) return;
    const text = selectedText(editor);
    if (text === "") return;
    clipboard.writeText(text).then(
      () => {
        if (!cut) return;
        editor.dispatch(editor.state.replaceSelection(""), {
          userEvent: "delete.cut",
          scrollIntoView: true,
        });
      },
      (reason: unknown) => log.error("Could not copy to the clipboard", reason),
    );
  }

  function copyText(text: string) {
    clipboard
      .writeText(text)
      .catch((reason: unknown) =>
        log.error("Could not copy to the clipboard", reason),
      );
  }

  function paste() {
    const editor = view();
    if (editor === null) return;
    void clipboard.readText().then((text) => {
      if (text === "") return;
      // As the keys paste it: no second marker in a list item.
      const pasted = pasteIntoListItem(text, editor.state);
      editor.dispatch(editor.state.replaceSelection(pasted), {
        userEvent: "input.paste",
        scrollIntoView: true,
      });
    });
  }

  /** Runs an editor command, as undo or redo. */
  function run(command: (target: EditorView) => boolean) {
    const editor = view();
    if (editor !== null) command(editor);
  }

  function editTable(action: TableAction) {
    const editor = view();
    if (editor === null || table === null) return;
    const { span } = table;
    const changes = tableChange(editor.state, span, action);
    if (changes === null) return;
    editor.dispatch({ changes, userEvent: "input" });
    // The selected cells go where they were moved.
    const after = spanAfter(span, action);
    selectDrawnSpan(editor, after && { ...after, from: span.from }, span.from);
  }

  /** Sets the side of the image the text goes round, or none. */
  function floatImage(float: ImageFloat | null) {
    const editor = view();
    if (editor === null || image === null) return;
    const { altFrom, altTo, alt } = image;
    // The note changed under the menu: nothing is written.
    if (editor.state.sliceDoc(altFrom, altTo) !== alt) return;
    const next = withImageFloat(alt, float);
    editor.dispatch({
      changes: { from: altFrom, to: altTo, insert: next },
      userEvent: "input",
    });
    // The menu stays open, as for the width: another side can be picked
    // at once, over the alt text as it is now.
    setImage({ altFrom, altTo: altFrom + next.length, alt: next });
  }

  /** Puts the name of the note in place of the text of the heading. */
  function headingFromName() {
    const editor = view();
    if (editor === null || heading === null || title === undefined) return;
    const { textFrom, textTo } = heading;
    // The note changed under the menu: nothing is written.
    const now = firstHeading(editor.state);
    if (now?.textFrom !== textFrom || now.textTo !== textTo) return;
    editor.dispatch({
      changes: { from: textFrom, to: textTo, insert: title.name },
      userEvent: "input",
    });
  }

  function selectAll() {
    const editor = view();
    if (editor === null || selectText(editor)) return;
    editor.dispatch({
      selection: EditorSelection.range(0, editor.state.doc.length),
    });
  }

  return (
    <ContextMenu.Root
      onOpenChange={(open) => {
        // The menu takes the focus: the text stays as it was while it had
        // it, the selection and the Markdown under the cursor in sight.
        // Let go when the text has the focus back (`heldSelection`): let
        // go before, live preview would hide the Markdown for a moment.
        const editor = view();
        if (editor === null || !open) return;
        holdSelection(editor, focused.current && !readOnly);
      }}
      onOpenChangeComplete={(open) => {
        // The focus went elsewhere, as to what was clicked to close it.
        // In a later task: base-ui gives the focus back after this, in a
        // microtask, and the text would be let go before it has it.
        const editor = view();
        if (open) return;
        if (editor === null) {
          releaseDrawnTable();
          return;
        }
        const emoji = pendingEmoji.current;
        pendingEmoji.current = false;
        const link = pendingLink.current;
        pendingLink.current = null;
        const rename = pendingRename.current;
        pendingRename.current = null;
        setTimeout(() => {
          // After base-ui gave the focus back, to a table maybe.
          releaseDrawnTable();
          if (!editor.hasFocus) holdSelection(editor, false);
          // With the focus back in the text: the picker takes it from
          // there, and gives it back there.
          if (emoji) openEmojiPicker(editor);
          if (link !== null) addLink(editor, link);
          // With the focus back: the editor of the new path takes it.
          if (rename !== null) title?.rename(rename);
        }, 0);
      }}
    >
      <ContextMenu.Trigger
        className="flex flex-1 flex-col"
        onContextMenuCapture={onContextMenuCapture}
      >
        {children}
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="z-50 outline-none">
          <ContextMenu.Popup
            // Back to the text, where the cursor is; to read, to the scroll
            // of the note, so the keys scroll it.
            finalFocus={() => {
              const editor = view();
              if (editor === null) return false;
              // To the selected cells of a table, so the keys act on them.
              const table = heldTableFocus();
              if (table !== null) return table;
              if (!readOnly) return editor.contentDOM;
              return scrollParentOf(editor.dom) ?? false;
            }}
            className={popup}
          >
            {/* First: they are there only on a link or on code, so they
                are seen at once. */}
            {heading !== null && title !== undefined && !readOnly && (
              <>
                <ContextMenu.Item
                  className={item}
                  disabled={
                    noteNameFromHeading(heading.text) === "" ||
                    noteNameFromHeading(heading.text) === title.name
                  }
                  onClick={() => {
                    pendingRename.current = noteNameFromHeading(heading.text);
                  }}
                >
                  <MenuItemBody icon="rename">
                    {t("editor.nameFromHeading")}
                  </MenuItemBody>
                </ContextMenu.Item>
                <ContextMenu.Item
                  className={item}
                  disabled={heading.text === title.name}
                  onClick={headingFromName}
                >
                  <MenuItemBody icon="inlineTitle">
                    {t("editor.headingFromName")}
                  </MenuItemBody>
                </ContextMenu.Item>
                <ContextMenu.Separator className={separator} />
              </>
            )}
            {webLink !== null && (
              <>
                {openWebLink !== null && (
                  <ContextMenu.Item
                    className={item}
                    onClick={() =>
                      openWebLink(webLink.url).catch((reason: unknown) =>
                        log.error("Could not open a link", reason),
                      )
                    }
                  >
                    <MenuItemBody icon={webLink.email ? "email" : "openLink"}>
                      {t(
                        webLink.email ? "editor.writeEmail" : "editor.openLink",
                      )}
                    </MenuItemBody>
                  </ContextMenu.Item>
                )}
                <ContextMenu.Item
                  className={item}
                  onClick={() =>
                    copyText(
                      webLink.email
                        ? webLink.url.replace(/^mailto:/i, "")
                        : webLink.url,
                    )
                  }
                >
                  <MenuItemBody icon={webLink.email ? "copy" : "link"}>
                    {t(webLink.email ? "editor.copyEmail" : "editor.copyLink")}
                  </MenuItemBody>
                </ContextMenu.Item>
                <ContextMenu.Separator className={separator} />
              </>
            )}
            {image !== null && (
              <>
                <ContextMenu.SubmenuRoot>
                  <ContextMenu.SubmenuTrigger
                    className={`${item} data-popup-open:bg-raise`}
                  >
                    <MenuItemBody icon="imageWrap">
                      {t("images.float")}
                    </MenuItemBody>
                    <SubmenuArrow />
                  </ContextMenu.SubmenuTrigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Positioner
                      sideOffset={-4}
                      collisionPadding={8}
                      className="z-50 outline-none"
                    >
                      <ContextMenu.Popup className={`${popup} min-w-40`}>
                        <ContextMenu.RadioGroup
                          value={parseImageAlt(image.alt).float ?? "none"}
                          onValueChange={(value: ImageFloat | "none") =>
                            floatImage(value === "none" ? null : value)
                          }
                        >
                          {(
                            [
                              ["none", "images.floatNone"],
                              ["left", "images.floatLeft"],
                              ["right", "images.floatRight"],
                            ] as const
                          ).map(([value, label]) => (
                            <ContextMenu.RadioItem
                              key={value}
                              value={value}
                              className={item}
                            >
                              <span className="min-w-0 flex-1 truncate">
                                {t(label)}
                              </span>
                              <span className="flex size-4 shrink-0 items-center justify-center">
                                <ContextMenu.RadioItemIndicator>
                                  <Check />
                                </ContextMenu.RadioItemIndicator>
                              </span>
                            </ContextMenu.RadioItem>
                          ))}
                        </ContextMenu.RadioGroup>
                      </ContextMenu.Popup>
                    </ContextMenu.Positioner>
                  </ContextMenu.Portal>
                </ContextMenu.SubmenuRoot>
                <ContextMenu.Separator className={separator} />
              </>
            )}
            {table !== null && (
              <>
                {!readOnly &&
                  (["row", "column"] as const).map((part) => (
                    <ContextMenu.SubmenuRoot key={part}>
                      <ContextMenu.SubmenuTrigger
                        className={`${item} data-popup-open:bg-raise`}
                      >
                        <MenuItemBody
                          icon={part === "row" ? "tableRow" : "tableColumn"}
                        >
                          {t(`table.${part}`)}
                        </MenuItemBody>
                        <SubmenuArrow />
                      </ContextMenu.SubmenuTrigger>
                      <ContextMenu.Portal>
                        <ContextMenu.Positioner
                          sideOffset={-4}
                          collisionPadding={8}
                          className="z-50 outline-none"
                        >
                          <ContextMenu.Popup className={popup}>
                            {TABLE_ITEMS[part].map((group, index) => (
                              <ContextMenu.Group key={index}>
                                {index > 0 && (
                                  <ContextMenu.Separator
                                    className={separator}
                                  />
                                )}
                                {group.map(([action, icon]) => (
                                  <ContextMenu.Item
                                    key={action}
                                    className={
                                      icon === "delete"
                                        ? `${item} text-danger`
                                        : item
                                    }
                                    disabled={!table.actions[action]}
                                    onClick={() => editTable(action)}
                                  >
                                    <MenuItemBody icon={icon}>
                                      {t(`table.${action}` as MessageKey)}
                                    </MenuItemBody>
                                  </ContextMenu.Item>
                                ))}
                              </ContextMenu.Group>
                            ))}
                          </ContextMenu.Popup>
                        </ContextMenu.Positioner>
                      </ContextMenu.Portal>
                    </ContextMenu.SubmenuRoot>
                  ))}
                {notePath !== undefined && (
                  <ContextMenu.CheckboxItem
                    className={item}
                    // All of them stretched: this one is too.
                    disabled={wide.all}
                    checked={wide.all || wide.keys.includes(table.key)}
                    onCheckedChange={(checked) =>
                      setWideTable(notePath, table.key, checked)
                    }
                  >
                    <MenuItemBody icon="tableWide">
                      {t("table.wide")}
                    </MenuItemBody>
                    <span className="flex size-4 shrink-0 items-center justify-center">
                      <ContextMenu.CheckboxItemIndicator>
                        <Check />
                      </ContextMenu.CheckboxItemIndicator>
                    </span>
                  </ContextMenu.CheckboxItem>
                )}
                <ContextMenu.CheckboxItem
                  className={item}
                  checked={wide.all}
                  onCheckedChange={wideTablesPreference.set}
                >
                  <MenuItemBody icon="tablesWide">
                    {t("table.wideAll")}
                  </MenuItemBody>
                  <span className="flex size-4 shrink-0 items-center justify-center">
                    <ContextMenu.CheckboxItemIndicator>
                      <Check />
                    </ContextMenu.CheckboxItemIndicator>
                  </span>
                </ContextMenu.CheckboxItem>
                <ContextMenu.Separator className={separator} />
              </>
            )}
            {code !== null && (
              <>
                <ContextMenu.Item
                  className={item}
                  onClick={() => copyText(code.text)}
                >
                  {/* "All" sets it apart from the line, in a block. */}
                  <MenuItemBody icon="code">
                    {t(code.block ? "editor.copyAllCode" : "editor.copyCode")}
                  </MenuItemBody>
                </ContextMenu.Item>
                {code.lines !== null && code.lines.count > 1 ? (
                  // Lines selected: they, in place of the line clicked.
                  <ContextMenu.Item
                    className={item}
                    onClick={() => copyText(code.lines!.text)}
                  >
                    <MenuItemBody icon="codeLine">
                      {t("editor.copyCodeLines", { count: code.lines.count })}
                    </MenuItemBody>
                  </ContextMenu.Item>
                ) : (
                  code.line !== null && (
                    <ContextMenu.Item
                      className={item}
                      onClick={() => copyText(code.line!)}
                    >
                      <MenuItemBody icon="codeLine">
                        {t("editor.copyCodeLine")}
                      </MenuItemBody>
                    </ContextMenu.Item>
                  )
                )}
                <ContextMenu.Separator className={separator} />
              </>
            )}
            <ContextMenu.Item
              className={item}
              disabled={readOnly || !steps.undo}
              onClick={() => run(undo)}
            >
              <MenuItemBody icon="undo" keys={keys("Mod+Z")}>
                {t("editor.undo")}
              </MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Item
              className={item}
              disabled={readOnly || !steps.redo}
              onClick={() => run(redo)}
            >
              <MenuItemBody icon="redo" keys={keys("Mod+Shift+Z")}>
                {t("editor.redo")}
              </MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Separator className={separator} />
            <ContextMenu.Item
              className={item}
              disabled={readOnly || !selected}
              onClick={() => copy(true)}
            >
              <MenuItemBody icon="cut" keys={keys("Mod+X")}>
                {t("editor.cut")}
              </MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Item
              className={item}
              disabled={!selected}
              onClick={() => copy(false)}
            >
              <MenuItemBody icon="copy" keys={keys("Mod+C")}>
                {t("editor.copy")}
              </MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Item
              className={item}
              disabled={readOnly}
              onClick={paste}
            >
              <MenuItemBody icon="paste" keys={keys("Mod+V")}>
                {t("editor.paste")}
              </MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Item
              className={item}
              disabled={readOnly}
              onClick={() => {
                pendingEmoji.current = true;
              }}
            >
              <MenuItemBody icon="emoji" keys={emojiShortcut}>
                {t("emoji.open")}
              </MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Separator className={separator} />
            <ContextMenu.Item
              className={item}
              disabled={readOnly}
              onClick={() => {
                pendingLink.current = "note";
              }}
            >
              <MenuItemBody icon="wikiLink">{t("editor.addLink")}</MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Item
              className={item}
              disabled={readOnly}
              onClick={() => {
                pendingLink.current = "web";
              }}
            >
              <MenuItemBody icon="link">
                {t("editor.addExternalLink")}
              </MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Separator className={separator} />
            <ContextMenu.Item className={item} onClick={selectAll}>
              <MenuItemBody icon="selectAll" keys={keys("Mod+A")}>
                {t("editor.selectAll")}
              </MenuItemBody>
            </ContextMenu.Item>
            <ContextMenu.Separator className={separator} />
            <ContextMenu.SubmenuRoot>
              <ContextMenu.SubmenuTrigger
                className={`${item} data-popup-open:bg-raise`}
              >
                <MenuItemBody icon="noteWidth">
                  {t("settings.width")}
                </MenuItemBody>
                <SubmenuArrow />
              </ContextMenu.SubmenuTrigger>
              <ContextMenu.Portal>
                <ContextMenu.Positioner
                  sideOffset={-4}
                  collisionPadding={8}
                  className="z-50 outline-none"
                >
                  <ContextMenu.Popup className={`${popup} min-w-40`}>
                    <ContextMenu.RadioGroup
                      value={width}
                      onValueChange={(value: NoteWidth) =>
                        noteWidthPreference.set(value)
                      }
                    >
                      {NOTE_WIDTHS.map(({ value, label }) => (
                        <ContextMenu.RadioItem
                          key={value}
                          value={value}
                          className={item}
                        >
                          <span className="min-w-0 flex-1 truncate">
                            {t(label)}
                          </span>
                          {/* As wide whether checked or not: they line up. */}
                          <span className="flex size-4 shrink-0 items-center justify-center">
                            <ContextMenu.RadioItemIndicator>
                              <Check />
                            </ContextMenu.RadioItemIndicator>
                          </span>
                        </ContextMenu.RadioItem>
                      ))}
                    </ContextMenu.RadioGroup>
                  </ContextMenu.Popup>
                </ContextMenu.Positioner>
              </ContextMenu.Portal>
            </ContextMenu.SubmenuRoot>
            <ContextMenu.CheckboxItem
              className={item}
              checked={inlineTitle}
              onCheckedChange={inlineTitlePreference.set}
            >
              <MenuItemBody icon="inlineTitle">
                {t("settings.inlineTitle")}
              </MenuItemBody>
              <span className="flex size-4 shrink-0 items-center justify-center">
                <ContextMenu.CheckboxItemIndicator>
                  <Check />
                </ContextMenu.CheckboxItemIndicator>
              </span>
            </ContextMenu.CheckboxItem>
            <ContextMenu.CheckboxItem
              className={item}
              checked={properties}
              onCheckedChange={propertiesPreference.set}
            >
              <MenuItemBody icon="properties">
                {t("editor.properties")}
              </MenuItemBody>
              <span className="flex size-4 shrink-0 items-center justify-center">
                <ContextMenu.CheckboxItemIndicator>
                  <Check />
                </ContextMenu.CheckboxItemIndicator>
              </span>
            </ContextMenu.CheckboxItem>
            <ContextMenu.CheckboxItem
              className={item}
              checked={lineNumbers}
              onCheckedChange={lineNumbersPreference.set}
            >
              <MenuItemBody icon="lineNumbers">
                {t("settings.lineNumbers")}
              </MenuItemBody>
              <span className="flex size-4 shrink-0 items-center justify-center">
                <ContextMenu.CheckboxItemIndicator>
                  <Check />
                </ContextMenu.CheckboxItemIndicator>
              </span>
            </ContextMenu.CheckboxItem>
            <ContextMenu.CheckboxItem
              className={item}
              checked={borders}
              onCheckedChange={noteBordersPreference.set}
            >
              <MenuItemBody icon="noteBorders">
                {t("editor.noteBorders")}
              </MenuItemBody>
              <span className="flex size-4 shrink-0 items-center justify-center">
                <ContextMenu.CheckboxItemIndicator>
                  <Check />
                </ContextMenu.CheckboxItemIndicator>
              </span>
            </ContextMenu.CheckboxItem>
            {(onSplit !== undefined ||
              onCloseTab !== undefined ||
              onClosePane !== undefined) && (
              <ContextMenu.Separator className={separator} />
            )}
            {onSplit !== undefined && (
              <>
                <ContextMenu.Item
                  className={item}
                  onClick={() => onSplit("row")}
                >
                  <MenuItemBody icon="splitRight">
                    {t("workspace.splitRight")}
                  </MenuItemBody>
                </ContextMenu.Item>
                <ContextMenu.Item
                  className={item}
                  onClick={() => onSplit("column")}
                >
                  <MenuItemBody icon="splitDown">
                    {t("workspace.splitDown")}
                  </MenuItemBody>
                </ContextMenu.Item>
              </>
            )}
            {onMoveToNewTab !== undefined && (
              <ContextMenu.Item className={item} onClick={onMoveToNewTab}>
                <MenuItemBody icon="newTab">
                  {t("workspace.moveToNewTab")}
                </MenuItemBody>
              </ContextMenu.Item>
            )}
            {onClosePane !== undefined && (
              <ContextMenu.Item className={item} onClick={onClosePane}>
                <MenuItemBody icon="closeTab" keys={closeTabShortcut}>
                  {t("workspace.closePane")}
                </MenuItemBody>
              </ContextMenu.Item>
            )}
            {onCloseTab !== undefined && (
              <ContextMenu.Item className={item} onClick={onCloseTab}>
                <MenuItemBody icon="closeTab" keys={closeTabShortcut}>
                  {t("workspace.closeTab")}
                </MenuItemBody>
              </ContextMenu.Item>
            )}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

/**
 * Puts a link in at the selection, as "Add link" and "Add external link"
 * of the menu, in Obsidian's way: to a note, "[[text]]", the suggestions
 * of the notes opened when there is a name to type; or to the web,
 * "[text](|)".
 */
function addLink(editor: EditorView, kind: "note" | "web"): void {
  const spec = (kind === "note" ? insertWikiLink : insertLink)(editor.state);
  if (spec === null) return;
  const empty = editor.state.selection.main.empty;
  editor.dispatch(spec);
  if (kind === "note" && empty) startCompletion(editor);
}
