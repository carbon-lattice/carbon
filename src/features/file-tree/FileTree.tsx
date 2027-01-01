import { ContextMenu } from "@base-ui/react/context-menu";
import type { TreeNode, Vault } from "@carbon/core";
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { isWithin, joinPath, nameOf, parentOf } from "../../lib/paths";
import { labelOf, type TreeRow, type TreeScope } from "./tree-rows";
import { useFileTree } from "./use-file-tree";
import { useVirtualRows } from "./use-virtual-rows";
import { useTreeMotion } from "./use-tree-motion";
import { ScrollArea } from "../../ui/ScrollArea";
import { NameInput } from "./NameInput";
import { RowTooltip } from "./RowTooltip";
import { useT } from "../i18n/i18n";
import { canBookmark, type BookmarksView } from "../bookmarks/use-bookmarks";
import { log } from "../log/log";
import { opensInTab } from "../media/media-file";
import { DisclosureChevron } from "../../ui/DisclosureChevron";
import { TreeMenu } from "./TreeMenu";
import { TreeNotice } from "./TreeNotice";
import { handleTreeKey } from "./tree-keys";
import { openClickPreference } from "./open-click";
import { useTreeCommands } from "./use-tree-commands";
import { useTreeDrag } from "./use-tree-drag";
import { useUndoNoteDeletion } from "./use-undo-note-deletion";
import { useDeselectOutside } from "./use-deselect-outside";

/**
 * Room for the scrollbar at the right of the rows, as `SCROLLBAR_ROOM`,
 * with the margin that keeps the bar off the resize handle.
 */
const TREE_SCROLLBAR_ROOM = "group-data-scrolls/scroll:pr-4.5";

/** Every row has this height, in pixels: the list is windowed by it. */
const ROW_HEIGHT = 26;
/** Room between two rows, in pixels, so their tints and frames stand apart. */
const ROW_GAP = 2;
/** From the top of a row to the top of the next one. */
const ROW_STEP = ROW_HEIGHT + ROW_GAP;
/** Room around the rows, in pixels: Tailwind's `px-2` at the sides. */
const LIST_PADDING = 8;
/** How far a level of the tree is shifted to the right, in pixels. */
const INDENT = 14;

/**
 * The file tree of the sidebar. Works with the mouse (a click opens a
 * note, or only selects it while the settings ask for a double one,
 * `openClickPreference`; a folder opens or closes with one; drag to move,
 * the right button for a menu of what can be done) and with the keyboard
 * alone: arrows, Enter, F2, Delete, Ctrl+X or Ctrl+C then Ctrl+V to move
 * or copy, Ctrl+Z to take back the last move, rename, copy or deletion, and
 * Ctrl+Shift+Z or Ctrl+Y to make it again.
 * Ctrl+click, the middle button and Ctrl+Enter open a note in a new tab.
 * Shift+click and Shift with the arrows pick several rows, which are then
 * deleted, dragged, cut, copied or moved together; Escape lets them go.
 */
export function FileTree({
  vault,
  scope = "vault",
  bookmarks,
  onReveal,
  showInFileManager,
}: {
  vault: Vault;
  /** Offered in the menu of a note or an image when given. */
  bookmarks?: BookmarksView;
  /** The vault, or the drafts (ADR-031), with a tree of their own. */
  scope?: TreeScope;
  /**
   * Opens the file manager of the system at an absolute path: offered in
   * the menu when given.
   */
  showInFileManager?: (path: string) => Promise<void>;
  /**
   * Makes the tree visible, for a command of the palette that acts in
   * it, such as "New folder".
   */
  onReveal?: () => void;
}) {
  const t = useT();
  const tree = useFileTree(vault, scope);
  const openClick = openClickPreference.use();
  useTreeCommands(tree, scope, onReveal);
  useUndoNoteDeletion(tree);
  const { viewportRef, onScroll, first, end, totalHeight, scrollToIndex } =
    useVirtualRows(tree.rows.length, ROW_STEP, LIST_PADDING);
  const { motion, done } = useTreeMotion(tree.rows);
  const {
    dragging,
    setDragging,
    dropFolder,
    setDropFolder,
    endDrag,
    dropZone,
  } = useTreeDrag(tree);
  /**
   * Whether the tree is being moved through with the arrows: only then is
   * the row the keys act on outlined. A click shows what it opened, not a
   * ring, and neither does the focus coming back after a menu or a dialog.
   */
  const [byKeys, setByKeys] = useState(false);
  /**
   * Whether the tree keeps the focus from a note shown now, even if notes
   * take it as they open (`focusOnOpenPreference`): after a deletion, as
   * another note is shown by itself, so Ctrl+Z takes the deletion back.
   * Not after a click, nor Enter, which open a note.
   */
  const [keepsFocus, setKeepsFocus] = useState(false);
  /** The tree with the empty space below its rows. */
  const area = useRef<HTMLDivElement>(null);
  useDeselectOutside(area, tree.selected !== null, () => tree.select(null));

  useEffect(() => {
    scrollToIndex(tree.selectedIndex);
  }, [scrollToIndex, tree.selectedIndex]);

  /**
   * What the menu of the right button acts on: the row pressed, which it
   * selects, or `null` for the empty space below the rows: the root.
   */
  const [menuTarget, setMenuTarget] = useState<TreeNode | null>(null);
  /**
   * What a menu item that types a name does, run once the menu is shut:
   * while it is open it holds the focus, and the field would lose it.
   */
  const pendingEdit = useRef<(() => void) | null>(null);

  function onContextMenu(event: MouseEvent<HTMLDivElement>) {
    const row =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-path]")
        : null;
    const path = row?.dataset.path ?? null;
    const node =
      path === null
        ? undefined
        : tree.rows.find(
            (r): r is Extract<typeof r, { kind: "node" }> =>
              r.kind === "node" && r.node.path === path,
          )?.node;
    // A row among the picked ones keeps them: the menu acts on them all.
    if (node === undefined || !tree.picked.has(node.path)) {
      tree.select(node?.path ?? null);
    }
    setMenuTarget(node ?? null);
    pendingEdit.current = null;
  }

  /** For a menu item that starts typing a name: runs `action` once shut. */
  function editLater(action: () => void) {
    pendingEdit.current = action;
  }

  const renderRow = (row: TreeRow) => {
    const indent = { paddingLeft: row.depth * INDENT + 6 };
    if (row.kind === "new") {
      return (
        <div
          key="new"
          className="flex shrink-0 items-center gap-1 pr-2"
          style={{ ...indent, height: ROW_HEIGHT }}
        >
          <DisclosureChevron hidden />
          <NameInput
            label={t(
              row.what === "note" ? "tree.newNoteName" : "tree.newFolderName",
            )}
            initial=""
            onCommit={(text) => finishEdit(() => tree.commitEdit(text))}
            onCancel={() => finishEdit(tree.cancelEdit)}
          />
        </div>
      );
    }

    const { node } = row;
    const isFolder = node.kind === "folder";
    const selected = tree.selected === node.path;
    const picked = tree.picked.has(node.path);
    const renaming =
      tree.edit?.kind === "rename" && tree.edit.path === node.path;
    const inDrop =
      dropFolder !== null &&
      dropFolder !== tree.root &&
      isWithin(node.path, dropFolder);
    const element = (
      <div
        id={rowId(node.path)}
        data-path={node.path}
        role="treeitem"
        aria-level={row.depth + 1}
        aria-selected={selected || picked}
        aria-expanded={isFolder ? tree.isExpanded(node.path) : undefined}
        draggable={!renaming}
        // A faint tint under the pointer, a gray one on the selected and
        // picked rows and the folder a drop goes to; the open note in the
        // accent, its tint and a thin frame, as the cell being edited in a
        // table, whatever else it is: a little stronger while selected too.
        className={`flex shrink-0 cursor-default items-center gap-1 rounded-md pr-2 select-none ${
          tree.activePath === node.path
            ? `shadow-[inset_0_0_0_1px_var(--cb-accent)] ${
                inDrop || picked || selected ? "bg-accent/20" : "bg-accent/12"
              }`
            : inDrop || picked || selected
              ? "bg-selected"
              : "hover:bg-raise"
        } ${
          selected && byKeys
            ? "outline-1 -outline-offset-1 outline-line-strong"
            : ""
        } ${
          tree.isCut(node.path) || dragging?.includes(node.path)
            ? "opacity-50"
            : ""
        } ${node.kind === "file" ? "text-muted" : ""}`}
        style={{ ...indent, height: ROW_HEIGHT }}
        onClick={(event) => {
          // A note opens with a click or a double one, as the settings
          // say, or in a new tab with Ctrl. A folder opens or closes at
          // once.
          if (event.shiftKey) tree.selectTo(node.path);
          else if (event.ctrlKey || event.metaKey) tree.activate(node, true);
          else if (isFolder || openClick === "single") tree.activate(node);
          else tree.select(node.path);
        }}
        onDoubleClick={(event) => {
          if (
            openClick === "double" &&
            !isFolder &&
            !event.shiftKey &&
            !event.ctrlKey &&
            !event.metaKey
          ) {
            tree.activate(node);
          }
        }}
        onAuxClick={(event) => {
          // The middle button opens a note in a new tab.
          if (event.button === 1 && !isFolder) {
            tree.activate(node, true);
          }
        }}
        onDragStart={(event) => {
          // A picked row takes the others along; another goes alone.
          const paths = picked ? tree.selection : [node.path];
          event.dataTransfer.setData("text/plain", paths.join("\n"));
          event.dataTransfer.effectAllowed = "move";
          setDragging(paths);
        }}
        onDragEnd={endDrag}
        {...dropZone(isFolder ? node.path : parentOf(node.path))}
      >
        <DisclosureChevron
          hidden={!isFolder}
          open={isFolder && tree.isExpanded(node.path)}
        />
        {renaming ? (
          <NameInput
            label={t("tree.newName", {
              name: nameOf(node.path),
            })}
            initial={labelOf(node)}
            onCommit={(text) => finishEdit(() => tree.commitEdit(text))}
            onCancel={() => finishEdit(tree.cancelEdit)}
          />
        ) : (
          <span className="truncate">{labelOf(node)}</span>
        )}
      </div>
    );
    // No tooltip over the field of a new name.
    if (renaming) return <Fragment key={node.path}>{element}</Fragment>;
    return (
      <RowTooltip key={node.path} vault={vault} node={node}>
        {element}
      </RowTooltip>
    );
  };

  /**
   * The rows in view; while a folder opens or closes, the rows it shows or
   * hides are drawn in a block that grows from nothing or shrinks to it,
   * so the rows below it slide. Only for a folder in view.
   */
  const renderRows = () => {
    const rows = tree.rows;
    const at = motion?.at ?? -1;
    if (motion === null || at - 1 < first || at - 1 >= end) {
      return rows.slice(first, end).map(renderRow);
    }
    const shown =
      motion.kind === "open"
        ? rows.slice(at, Math.min(end, at + motion.rows.length))
        : motion.rows.slice(0, end - first);
    const after =
      motion.kind === "open" ? Math.min(end, at + motion.rows.length) : at;
    return [
      ...rows.slice(first, at).map(renderRow),
      <div
        key={`motion-${motion.key}`}
        className={`flex shrink-0 flex-col overflow-hidden ${
          motion.kind === "open" ? "cb-tree-open" : "cb-tree-close"
        }`}
        style={
          {
            gap: ROW_GAP,
            // The rows with the room between them, not after the last:
            // the list puts that after the block.
            "--cb-tree-height": `${shown.length * ROW_STEP - ROW_GAP}px`,
          } as CSSProperties
        }
        // The rows of a closing folder are gone already: only drawn.
        aria-hidden={motion.kind === "close" ? true : undefined}
        inert={motion.kind === "close"}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) done();
        }}
      >
        {shown.map(renderRow)}
      </div>,
      ...rows.slice(after, end).map(renderRow),
    ];
  };

  const finishEdit = (action: () => void) => {
    action();
    viewportRef.current?.focus();
  };

  return (
    <div className="flex h-full flex-col">
      <TreeNotice tree={tree} />

      <ContextMenu.Root
        onOpenChangeComplete={(open) => {
          const edit = pendingEdit.current;
          pendingEdit.current = null;
          // After the menu is gone and has handed the focus back, in a
          // task of its own: then the field can keep the focus.
          if (!open && edit !== null) setTimeout(edit, 0);
        }}
      >
        {/* The right button anywhere in the tree: on a row, or below them. */}
        <ContextMenu.Trigger
          ref={area}
          className="flex min-h-0 flex-1 flex-col"
          onContextMenu={onContextMenu}
        >
          <ScrollArea
            ref={viewportRef}
            rootClassName="flex-1"
            // Off the edge of the sidebar: the handle that resizes it is
            // there, as wide (`w-1.5`, ResizeHandle).
            scrollbarClassName="mr-1.5"
            role="tree"
            aria-label={t(scope === "drafts" ? "shell.drafts" : "shell.files")}
            aria-activedescendant={
              tree.selected === null ? undefined : rowId(tree.selected)
            }
            tabIndex={0}
            data-keeps-focus={keepsFocus ? "" : undefined}
            className={`flex-1 focus-visible:bg-bg/40 ${
              dropFolder === tree.root ? "bg-raise" : ""
            }`}
            onScroll={onScroll}
            onKeyDown={(event) => {
              // Only the arrows move the row the keys act on: Escape or
              // Delete leave nothing to show.
              if (event.key.startsWith("Arrow")) setByKeys(true);
              setKeepsFocus(event.key !== "Enter");
              handleTreeKey(event, tree);
            }}
            onPointerDown={() => {
              setByKeys(false);
              setKeepsFocus(false);
            }}
            // A click on the empty space, not on a row nor a name being
            // typed, lets the selection go: the open note stays marked.
            onClick={(event) => {
              if (
                event.button === 0 &&
                event.target instanceof Element &&
                event.target.closest("[data-path], input, textarea") === null
              ) {
                tree.select(null);
              }
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                setByKeys(false);
              }
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                setDropFolder(null);
              }
            }}
            {...dropZone(tree.root)}
          >
            {tree.loading ? null : tree.rows.length === 0 ? (
              <p className="px-3 py-4 text-center text-faint">
                {t(scope === "drafts" ? "drafts.empty" : "tree.empty")}
              </p>
            ) : (
              <div
                className={`px-2 ${TREE_SCROLLBAR_ROOM}`}
                style={{ height: totalHeight }}
              >
                <div
                  className="flex flex-col"
                  style={{
                    gap: ROW_GAP,
                    transform: `translateY(${LIST_PADDING + first * ROW_STEP}px)`,
                  }}
                >
                  {renderRows()}
                </div>
              </div>
            )}
          </ScrollArea>
        </ContextMenu.Trigger>
        <TreeMenu
          target={menuTarget}
          count={
            menuTarget !== null && tree.picked.has(menuTarget.path)
              ? tree.picked.size
              : 1
          }
          // After an item that starts typing a name, the field has the
          // focus; after the others, the tree takes it back.
          finalFocus={() =>
            pendingEdit.current !== null ? false : viewportRef.current
          }
          onOpen={
            menuTarget !== null &&
            !tree.picked.has(menuTarget.path) &&
            (menuTarget.kind === "note" || opensInTab(menuTarget.path))
              ? (target) => tree.openAt(menuTarget, target)
              : undefined
          }
          onNewNote={() => editLater(() => tree.startNew("note"))}
          onNewFolder={() => editLater(() => tree.startNew("folder"))}
          onRename={() => editLater(tree.startRename)}
          onDelete={() => {
            setKeepsFocus(true);
            tree.remove();
          }}
          onCut={tree.cutSelected}
          onCopy={tree.copySelected}
          onPaste={tree.paste}
          canPaste={tree.canPaste}
          onUndo={tree.undo}
          canUndo={tree.canUndo}
          onRedo={tree.redo}
          canRedo={tree.canRedo}
          onMoveToRoot={tree.canMoveToRoot ? tree.moveToRoot : undefined}
          moveToRootLabel={t(
            scope === "drafts" ? "drafts.moveToRoot" : "tree.moveToRoot",
          )}
          onMoveAcross={tree.moveAcross}
          bookmark={
            bookmarks === undefined ||
            menuTarget === null ||
            tree.picked.has(menuTarget.path) ||
            !canBookmark(menuTarget.path)
              ? undefined
              : {
                  on: bookmarks.has(menuTarget.path),
                  toggle: () => bookmarks.toggle(menuTarget.path),
                }
          }
          moveAcrossLabel={t(
            scope === "drafts" ? "drafts.moveToVault" : "tree.moveToDrafts",
          )}
          onShowInFileManager={
            showInFileManager === undefined
              ? undefined
              : () => {
                  // The row of the menu, or the folder of the tree itself.
                  const path = joinPath(
                    vault.root,
                    menuTarget === null ? tree.root : menuTarget.path,
                  );
                  showInFileManager(path).catch((reason: unknown) =>
                    log.error("Could not open the file manager", reason),
                  );
                }
          }
        />
      </ContextMenu.Root>
    </div>
  );
}

function rowId(path: string): string {
  return `file-tree:${path}`;
}
