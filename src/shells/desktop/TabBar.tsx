import { ContextMenu } from "@base-ui/react/context-menu";
import { useState, type DragEvent } from "react";
import { useT } from "../../features/i18n/i18n";
import { MenuItemBody } from "../../features/ui/MenuItemBody";
import { APP_MARK_ROOM, WINDOW_CONTROLS_ROOM } from "./layout";
import { Tooltip } from "../../features/ui/Tooltip";
import {
  draggedTab,
  startTabDrag,
  useDraggedTab,
} from "../../features/workspace/tab-drag";
import type { SplitDirection } from "../../features/workspace/workspace";

export interface TabBarTab {
  id: number;
  /** What the tab is called. */
  label: string;
  /** Shown on hover: the full path of the note. */
  title: string;
}

interface TabBarProps {
  tabs: readonly TabBarTab[];
  activeId: number | null;
  onActivate: (id: number) => void;
  onClose: (id: number) => void;
  /**
   * The tabs can be dragged, to another place in a row of tabs or to a
   * side of a pane, and a tab dropped on this row goes before the tab at
   * `index`. Without it, they stay where they are.
   */
  onDropTab?: (id: number, index: number) => void;
  /** Opens the note of a tab in a new pane, from the menu of the tab. */
  onSplit?: (id: number, direction: SplitDirection) => void;
  /** The bar is at the top right: it leaves the window buttons room. */
  leaveRoom?: boolean;
  /** The bar is at the top left: it leaves the mark of the app room. */
  leaveRoomStart?: boolean;
  /** The bar is at the top of the window: its empty space drags it. */
  dragsWindow?: boolean;
  /**
   * The pane is not the one worked in: its tabs are dimmed, not the bar,
   * which runs on as one with the bars beside it.
   */
  dimmed?: boolean;
}

const menuItem =
  "flex h-7 cursor-default items-center gap-2 rounded-sm px-2 outline-none select-none data-highlighted:bg-raise";

/**
 * The row of tabs above the note. Layout only. At the top of the window
 * its empty space drags the window, which has no system title bar. Each
 * tab is a rounded button as wide as its name, a little apart from the
 * next; it can be dragged to another place, and its menu splits the pane.
 */
export function TabBar({
  tabs,
  activeId,
  onActivate,
  onClose,
  onDropTab,
  onSplit,
  leaveRoom = false,
  leaveRoomStart = false,
  dragsWindow = true,
  dimmed = false,
}: TabBarProps) {
  const t = useT();
  const dragging = useDraggedTab();
  /** Where a tab dragged over the row would go: before the tab at it. */
  const [dropAt, setDropAt] = useState<number | null>(null);
  if (dragging === null && dropAt !== null) setDropAt(null);
  const dragRegion = dragsWindow ? { "data-tauri-drag-region": true } : {};

  /** The place in the row under the pointer: before the first tab whose middle is past it. */
  function placeAt(event: DragEvent<HTMLDivElement>): number {
    const items = event.currentTarget.querySelectorAll("[data-tab]");
    let index = 0;
    for (const item of items) {
      const box = item.getBoundingClientRect();
      if (event.clientX > box.left + box.width / 2) index++;
    }
    return index;
  }

  return (
    <div
      {...dragRegion}
      className={`flex h-bar shrink-0 items-stretch border-b border-line bg-panel ${
        leaveRoom ? WINDOW_CONTROLS_ROOM : ""
      } ${leaveRoomStart ? APP_MARK_ROOM : ""}`}
    >
      <div
        {...dragRegion}
        role="tablist"
        aria-label={t("tabs.openNotes")}
        className={`relative flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1.5 ${
          dimmed ? "opacity-60" : ""
        }`}
        onDragOver={(event) => {
          if (onDropTab === undefined || draggedTab() === null) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDropAt(placeAt(event));
        }}
        onDragLeave={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null)
          ) {
            setDropAt(null);
          }
        }}
        onDrop={(event) => {
          const id = draggedTab();
          setDropAt(null);
          if (onDropTab === undefined || id === null) return;
          event.preventDefault();
          onDropTab(id, placeAt(event));
        }}
      >
        {tabs.map((tab, index) => {
          const active = tab.id === activeId;
          return (
            <ContextMenu.Root key={tab.id} disabled={onSplit === undefined}>
              <ContextMenu.Trigger
                data-tab=""
                // A rounded button of its own, as wide as its name, filled and
                // edged so it stands out from the bar. The one shown is in
                // the color of the note below it, with a stronger edge.
                className={`relative flex h-8 max-w-52 min-w-20 shrink-0 items-center rounded-md border transition-colors duration-100 ${
                  active
                    ? "border-line-strong bg-bg text-fg shadow-xs"
                    : "border-line bg-raise text-muted hover:bg-selected hover:text-fg"
                } ${dragging === tab.id ? "opacity-50" : ""}`}
                draggable={onDropTab !== undefined}
                onDragStart={(event) => startTabDrag(event, tab.id)}
                // The middle button closes a tab, as in a browser.
                onAuxClick={(event) => {
                  if (event.button === 1) onClose(tab.id);
                }}
              >
                {dropAt === index && <DropMark />}
                <Tooltip label={tab.title}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className="h-full min-w-0 flex-1 truncate rounded-md pr-1 pl-2.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-line-strong"
                    onClick={() => onActivate(tab.id)}
                  >
                    {tab.label}
                  </button>
                </Tooltip>
                <button
                  type="button"
                  aria-label={t("tabs.close", { name: tab.label })}
                  className="mr-1 flex size-6 shrink-0 items-center justify-center rounded-sm text-faint hover:bg-line-strong/50 hover:text-fg"
                  onClick={() => onClose(tab.id)}
                >
                  <svg
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                    className="size-5"
                  >
                    <path
                      d="M4 4l8 8M12 4l-8 8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  </svg>
                </button>
                {dropAt === tabs.length && index === tabs.length - 1 && (
                  <DropMark end />
                )}
              </ContextMenu.Trigger>
              {onSplit !== undefined && (
                <ContextMenu.Portal>
                  <ContextMenu.Positioner className="z-50 outline-none">
                    <ContextMenu.Popup className="min-w-44 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none">
                      <ContextMenu.Item
                        className={menuItem}
                        onClick={() => onSplit(tab.id, "row")}
                      >
                        <MenuItemBody icon="splitRight">
                          {t("workspace.splitRight")}
                        </MenuItemBody>
                      </ContextMenu.Item>
                      <ContextMenu.Item
                        className={menuItem}
                        onClick={() => onSplit(tab.id, "column")}
                      >
                        <MenuItemBody icon="splitDown">
                          {t("workspace.splitDown")}
                        </MenuItemBody>
                      </ContextMenu.Item>
                      <ContextMenu.Separator className="mx-1 my-1 h-px bg-line" />
                      <ContextMenu.Item
                        className={menuItem}
                        onClick={() => onClose(tab.id)}
                      >
                        <MenuItemBody icon="closeTab">
                          {t("workspace.closeTab")}
                        </MenuItemBody>
                      </ContextMenu.Item>
                    </ContextMenu.Popup>
                  </ContextMenu.Positioner>
                </ContextMenu.Portal>
              )}
            </ContextMenu.Root>
          );
        })}
      </div>
    </div>
  );
}

/** Where a dragged tab would go: a line in the gap before a tab, or after the last. */
function DropMark({ end = false }: { end?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-y-0.5 w-0.5 rounded-full bg-link ${
        end ? "-right-0.75" : "-left-0.75"
      }`}
    />
  );
}
