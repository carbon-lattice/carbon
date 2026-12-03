import { Menu } from "@base-ui/react/menu";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import {
  BellIcon,
  CalendarIcon,
  GraphIcon,
  PanelIcon,
} from "../../../ui/icons";
import {
  MenuCheckboxItem,
  MenuCheckboxMark,
  MenuPanel,
  MenuSeparator,
} from "../../../ui/menu";
import { useT, type MessageKey } from "../../../features/i18n/i18n";
import {
  hiddenTopRowButtonsPreference,
  setTopRowButtonShown,
  type TopRowButtonId,
} from "../../../features/settings/top-row-buttons";

interface Item {
  id: TopRowButtonId;
  label: MessageKey;
  icon: ReactNode;
}

const ICON = "size-4 shrink-0 opacity-80";

/** The buttons, in groups as they stand in the row. */
const GROUPS: readonly (readonly Item[])[] = [
  [
    {
      id: "graph",
      label: "topRow.graphButton",
      icon: <GraphIcon className={ICON} />,
    },
    {
      id: "calendar",
      label: "topRow.calendarButton",
      icon: <CalendarIcon className={ICON} />,
    },
    {
      id: "notifications",
      label: "topRow.notificationsButton",
      icon: <BellIcon className={ICON} />,
    },
  ],
  [
    {
      id: "left",
      label: "panels.leftButton",
      icon: <PanelIcon side="left" open className={ICON} />,
    },
    {
      id: "right",
      label: "panels.rightButton",
      icon: <PanelIcon side="right" open className={ICON} />,
    },
  ],
];

/**
 * The menu of the right button on the top row: on the empty part the
 * window is dragged by, or on the buttons in the top right corner. It
 * shows or hides the buttons there: the graph, the calendar and the
 * notifications, then those of the side panels. Parts of the row
 * with a menu of their own, such as a tab, keep theirs. Not without a
 * vault: there are no panels then.
 */
export function HeaderMenu({ enabled }: { enabled: boolean }) {
  const t = useT();
  const hidden = hiddenTopRowButtonsPreference.use();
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
        {GROUPS.map((items, index) => (
          <Fragment key={items[0].id}>
            {index > 0 && <MenuSeparator />}
            {items.map(({ id, label, icon }) => (
              <MenuCheckboxItem
                key={id}
                checked={!hidden.includes(id)}
                onCheckedChange={(checked) => setTopRowButtonShown(id, checked)}
              >
                <MenuCheckboxMark />
                {icon}
                <span className="min-w-0 flex-1 truncate">{t(label)}</span>
              </MenuCheckboxItem>
            ))}
          </Fragment>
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
