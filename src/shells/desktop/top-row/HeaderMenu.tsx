import { Menu } from "@base-ui/react/menu";
import { useEffect, useState } from "react";
import { PanelIcon } from "../../../ui/icons";
import {
  MenuCheckboxItem,
  MenuCheckboxMark,
  MenuPanel,
} from "../../../ui/menu";
import { useT, type MessageKey } from "../../../features/i18n/i18n";
import {
  hiddenPanelButtonsPreference,
  setPanelButtonShown,
  type PanelSide,
} from "../../../features/settings/panel-buttons";

const ITEMS: { side: PanelSide; label: MessageKey }[] = [
  { side: "left", label: "panels.leftButton" },
  { side: "right", label: "panels.rightButton" },
];

/**
 * The menu of the right button on the top row: on the empty part the
 * window is dragged by, or on the buttons in the top right corner. It
 * shows or hides the buttons of the side panels there. Parts of the row
 * with a menu of their own, such as a tab, keep theirs. Not without a
 * vault: there are no panels then.
 */
export function HeaderMenu({ enabled }: { enabled: boolean }) {
  const t = useT();
  const hidden = hiddenPanelButtonsPreference.use();
  /** Where the menu was asked for, while it is open. */
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const onContextMenu = (event: MouseEvent) => {
      // A menu of its own, such as the one of the toolbar, took it.
      if (event.defaultPrevented) return;
      if (!(event.target instanceof Element)) return;
      if (!onTopRow(event.target)) return;
      event.preventDefault();
      setAt({ x: event.clientX, y: event.clientY });
    };
    document.addEventListener("contextmenu", onContextMenu);
    return () => document.removeEventListener("contextmenu", onContextMenu);
  }, [enabled]);

  return (
    <Menu.Root
      open={at !== null}
      onOpenChange={(next) => {
        if (!next) setAt(null);
      }}
    >
      <MenuPanel
        positioner={{
          anchor:
            at === null
              ? null
              : {
                  getBoundingClientRect: () =>
                    DOMRect.fromRect({ x: at.x, y: at.y, width: 0, height: 0 }),
                },
          side: "bottom",
          align: "start",
          collisionPadding: 8,
        }}
      >
        {ITEMS.map(({ side, label }) => (
          <MenuCheckboxItem
            key={side}
            checked={!hidden.includes(side)}
            onCheckedChange={(checked) => setPanelButtonShown(side, checked)}
          >
            <MenuCheckboxMark />
            <PanelIcon
              side={side}
              open
              className="size-4 shrink-0 opacity-80"
            />
            <span className="min-w-0 flex-1 truncate">{t(label)}</span>
          </MenuCheckboxItem>
        ))}
      </MenuPanel>
    </Menu.Root>
  );
}

/**
 * Whether a right click on `target` is on the top row: on the buttons in
 * its right corner, or right on a part of it the window is dragged by, not
 * on what stands on that part, such as a tab. The toolbar is dragged by
 * its empty end too, but that is below the row.
 */
function onTopRow(target: Element): boolean {
  if (target.closest("[data-window-controls]") !== null) return true;
  return (
    target.hasAttribute("data-tauri-drag-region") &&
    target.getBoundingClientRect().top <= 1
  );
}
