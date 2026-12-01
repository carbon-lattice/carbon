import { ContextMenu } from "@base-ui/react/context-menu";
import type { ReactNode } from "react";
import { useT } from "../../../features/i18n/i18n";
import { SlidePanel } from "../panels/SlidePanel";
import { TOOLBAR_WIDTH } from "../panels/layout";
import { SortableGroup } from "./SortableGroup";
import { ToolbarGroup } from "./ToolbarButton";
import type { ToolbarItem } from "./toolbar-item";
import { ToolbarMenu } from "./ToolbarMenu";

interface ToolbarProps {
  /** Shown, or slid shut to the left edge. */
  open: boolean;
  /** The buttons from the top, the hidden ones too, in their order. */
  items: readonly ToolbarItem[];
  /** The ids of the buttons at the top that are hidden. */
  hidden: ReadonlySet<string>;
  /** Shows a button at the top, or hides it: from the right-click menu. */
  onShowItem: (id: string, shown: boolean) => void;
  /**
   * Moves a button at the top to `to` among those shown: dragged there,
   * or by Alt+Up and Alt+Down.
   */
  onMoveItem: (id: string, to: number) => void;
  /** Whether the buttons at the top stand in another order than usual. */
  reordered: boolean;
  /** Puts them back in their usual order: greyed out while they are. */
  onResetOrder: () => void;
  /**
   * The buttons at the foot, such as the settings, parted from those above
   * by a line across the whole toolbar.
   */
  footer: readonly ToolbarItem[];
  /** What stands above them in that group: the notifications. */
  footerStart?: ReactNode;
  /** What stands below them in that group, at the very foot: the vault. */
  footerEnd?: ReactNode;
}

/**
 * The strip at the left edge of the window with small buttons, one above
 * the other, below the top row: as wide as that row is tall, so it stands
 * right under the mark in the corner. Layout only: what the buttons do
 * comes from outside. The right button above the foot opens a menu that
 * shows or hides each button at the top. Those can be dragged up and down to another
 * place, or moved by Alt+Up and Alt+Down while one has the focus.
 *
 * The buttons at the foot are always there. In a window too low for all
 * of them, the buttons at the top scroll, by the wheel or as the focus
 * moves, with no scroll bar: they fade out at an edge more lie beyond.
 */
export function Toolbar({
  open,
  items,
  hidden,
  onShowItem,
  onMoveItem,
  reordered,
  onResetOrder,
  footer,
  footerStart,
  footerEnd,
}: ToolbarProps) {
  const t = useT();
  return (
    <SlidePanel open={open} width={TOOLBAR_WIDTH}>
      <nav
        aria-label={t("shell.toolbar")}
        className="flex h-full flex-col border-r border-line bg-panel"
      >
        <ContextMenu.Root>
          {/* Only the buttons it lists and the room below them: the
              buttons at the foot cannot be hidden, and keep out of it. */}
          <ContextMenu.Trigger className="flex min-h-0 flex-1 flex-col">
            <SortableGroup
              items={items.filter((item) => !hidden.has(item.id))}
              onMove={onMoveItem}
            />
            <div data-tauri-drag-region className="min-h-0 flex-1" />
          </ContextMenu.Trigger>
          <ToolbarMenu
            items={items}
            hidden={hidden}
            onShowItem={onShowItem}
            reordered={reordered}
            onResetOrder={onResetOrder}
          />
        </ContextMenu.Root>
        <ToolbarGroup
          items={footer}
          start={footerStart}
          end={footerEnd}
          className="border-t border-line"
        />
      </nav>
    </SlidePanel>
  );
}
