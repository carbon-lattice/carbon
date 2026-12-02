import { ContextMenu } from "@base-ui/react/context-menu";
import { useState, type DragEvent } from "react";
import { useT } from "../../../features/i18n/i18n";
import { APP_MARK_ROOM, WINDOW_CONTROLS_ROOM } from "../panels/layout";
import { Tooltip } from "../../../ui/Tooltip";
import {
  draggedItem,
  startDrag,
  useDraggedItem,
  type DraggedItem,
} from "../../../features/workspace/workspace-drag";
import type { SplitDirection } from "../../../features/workspace/workspace";
import { CloseIcon, PanesIcon } from "../../../ui/icons";
import { TabMenu } from "./TabMenu";

export interface TabBarTab {
  id: number;
  /** What the tab is called. */
  label: string;
  /** Shown on hover: the full path of the note. */
  title: string;
  /** How many panes the tab is split into; a badge tells it from 2 on. */
  panes?: number;
}

interface TabBarProps {
  tabs: readonly TabBarTab[];
  activeId: number | null;
  onActivate: (id: number) => void;
  onClose: (id: number) => void;
  /**
   * The tabs can be dragged, to another place in the row or into the
   * panes of the tab shown, and a tab or a pane dropped on the row goes
   * before the tab at `index`. Without it, they stay where they are.
   */
  onDrop?: (item: DraggedItem, index: number) => void;
  /** Splits the active pane of a tab, from the menu of the tab. */
  onSplit?: (id: number, direction: SplitDirection) => void;
  /** The bar is at the top right: it leaves the window buttons room. */
  leaveRoom?: boolean;
  /** The bar is at the top left: it leaves the mark of the app room. */
  leaveRoomStart?: boolean;
}

/**
 * The row of tabs at the top of the window. Layout only. Its empty space
 * drags the window, which has no system title bar. Each tab is a rounded
 * button as wide as its name, a little apart from the next, with the
 * number of its panes when it is split; it can be dragged to another
 * place, and its menu splits it.
 */
export function TabBar({
  tabs,
  activeId,
  onActivate,
  onClose,
  onDrop,
  onSplit,
  leaveRoom = false,
  leaveRoomStart = false,
}: TabBarProps) {
  const t = useT();
  const dragging = useDraggedItem();
  /** Where a tab or pane dragged over the row would go: before the tab at it. */
  const [dropAt, setDropAt] = useState<number | null>(null);
  if (dragging === null && dropAt !== null) setDropAt(null);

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
      data-tauri-drag-region
      className={`flex h-bar shrink-0 items-stretch border-b border-line bg-panel ${
        leaveRoom ? WINDOW_CONTROLS_ROOM : ""
      } ${leaveRoomStart ? APP_MARK_ROOM : ""}`}
    >
      <div
        data-tauri-drag-region
        role="tablist"
        aria-label={t("tabs.openNotes")}
        className="relative flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1.5"
        onDragOver={(event) => {
          if (onDrop === undefined || draggedItem() === null) return;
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
          const item = draggedItem();
          setDropAt(null);
          if (onDrop === undefined || item === null) return;
          event.preventDefault();
          onDrop(item, placeAt(event));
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
                } ${
                  dragging?.kind === "tab" && dragging.id === tab.id
                    ? "opacity-50"
                    : ""
                }`}
                draggable={onDrop !== undefined}
                onDragStart={(event) =>
                  startDrag(event, { kind: "tab", id: tab.id })
                }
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
                {(tab.panes ?? 1) > 1 && <PaneCount count={tab.panes ?? 1} />}
                <button
                  type="button"
                  aria-label={t("tabs.close", { name: tab.label })}
                  className="mr-1 flex size-6 shrink-0 items-center justify-center rounded-sm text-faint hover:bg-line-strong/50 hover:text-fg"
                  onClick={() => onClose(tab.id)}
                >
                  <CloseIcon className="size-5" />
                </button>
                {dropAt === tabs.length && index === tabs.length - 1 && (
                  <DropMark end />
                )}
              </ContextMenu.Trigger>
              {onSplit !== undefined && (
                <TabMenu
                  onSplit={(direction) => onSplit(tab.id, direction)}
                  onClose={() => onClose(tab.id)}
                />
              )}
            </ContextMenu.Root>
          );
        })}
      </div>
    </div>
  );
}

/** The number of panes of a split tab: a small frame cut in two and the count. */
function PaneCount({ count }: { count: number }) {
  const t = useT();
  return (
    <span
      aria-label={t("tabs.panes", { count })}
      className="mr-0.5 flex shrink-0 items-center gap-0.5 rounded-sm border border-line px-1 text-small text-faint tabular-nums"
    >
      <PanesIcon className="size-3" />
      {count}
    </span>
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
