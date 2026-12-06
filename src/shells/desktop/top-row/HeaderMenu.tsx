import { Menu } from "@base-ui/react/menu";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import {
  BellIcon,
  BugIcon,
  CalendarIcon,
  GraphIcon,
  HomeIcon,
  PanelIcon,
} from "../../../ui/icons";
import {
  MenuCheckboxItem,
  MenuCheckboxMark,
  MenuLabel,
  MenuPanel,
  MenuSeparator,
} from "../../../ui/menu";
import { useT, type MessageKey } from "../../../features/i18n/i18n";
import {
  hiddenTopRowButtonsPreference,
  setTopRowButtonShown,
  type TopRowButtonId,
} from "../../../features/settings/top-row-buttons";
import { graphEnabledPreference } from "../../../features/graph/graph-options";
import { homeEnabledPreference } from "../../../features/home/home-options";
import { calendarEnabledPreference } from "../../../features/calendar/calendar-options";
import { notificationsEnabledPreference } from "../../../features/notifications/notification-options";

interface Item {
  id: TopRowButtonId;
  label: MessageKey;
  icon: ReactNode;
}

const ICON = "size-4 shrink-0 opacity-80";

/**
 * The buttons, in groups in the order they stand in the row; the dev
 * tools last, in dev builds only.
 */
const GROUPS: readonly (readonly Item[])[] = [
  [
    {
      id: "home",
      label: "topRow.home",
      icon: <HomeIcon className={ICON} />,
    },
  ],
  [
    {
      id: "graph",
      label: "topRow.graph",
      icon: <GraphIcon className={ICON} />,
    },
    {
      id: "calendar",
      label: "topRow.calendar",
      icon: <CalendarIcon className={ICON} />,
    },
    {
      id: "notifications",
      label: "topRow.notifications",
      icon: <BellIcon className={ICON} />,
    },
  ],
  [
    {
      id: "left",
      label: "topRow.leftPanel",
      icon: <PanelIcon side="left" open className={ICON} />,
    },
    {
      id: "right",
      label: "topRow.rightPanel",
      icon: <PanelIcon side="right" open className={ICON} />,
    },
  ],
  ...(import.meta.env.DEV
    ? [
        [
          {
            id: "dev",
            label: "topRow.dev",
            icon: <BugIcon className={ICON} />,
          } satisfies Item,
        ],
      ]
    : []),
];

/**
 * The menu of the right button on the top row: on the empty part the
 * window is dragged by, or on the buttons in the top right corner. It
 * shows or hides the buttons of the row: the start page, the graph, the
 * calendar and the notifications, those of the side panels and the dev
 * tools, under one heading, so each item is named by what it opens. Parts of the row
 * with a menu of their own, such as a tab, keep theirs. Not without a
 * vault: there are no panels then.
 */
export function HeaderMenu({ enabled }: { enabled: boolean }) {
  const t = useT();
  const hidden = hiddenTopRowButtonsPreference.use();
  // The buttons of the start page, the graph, the calendar and the
  // notifications not while their module is off.
  const home = homeEnabledPreference.use();
  const graph = graphEnabledPreference.use();
  const calendar = calendarEnabledPreference.use();
  const notifications = notificationsEnabledPreference.use();
  const groups = GROUPS.map((items) =>
    items.filter(
      ({ id }) =>
        (home || id !== "home") &&
        (graph || id !== "graph") &&
        (calendar || id !== "calendar") &&
        (notifications || id !== "notifications"),
    ),
  ).filter((items) => items.length > 0);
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
        <MenuLabel>{t("topRow.buttons")}</MenuLabel>
        {groups.map((items, index) => (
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
