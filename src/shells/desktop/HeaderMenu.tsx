import { Menu } from "@base-ui/react/menu";
import {
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { useT, type MessageKey } from "../../features/i18n/i18n";
import {
  hiddenPanelButtonsPreference,
  setPanelButtonShown,
  type PanelSide,
} from "../../features/settings/panel-buttons";
import { PanelIcon } from "./PanelToggle";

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
      <Menu.Portal>
        <Menu.Positioner
          anchor={
            at === null
              ? null
              : {
                  getBoundingClientRect: () =>
                    DOMRect.fromRect({ x: at.x, y: at.y, width: 0, height: 0 }),
                }
          }
          side="bottom"
          align="start"
          collisionPadding={8}
          className="z-50 outline-none"
        >
          <Menu.Popup className="min-w-56 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none">
            {ITEMS.map(({ side, label }) => (
              <Menu.CheckboxItem
                key={side}
                className="flex h-7 cursor-default items-center gap-2 rounded-sm px-2 outline-none select-none data-highlighted:bg-raise"
                checked={!hidden.includes(side)}
                onCheckedChange={(checked) =>
                  setPanelButtonShown(side, checked)
                }
              >
                <span className="flex size-4 shrink-0 items-center justify-center">
                  <Menu.CheckboxItemIndicator
                    render={
                      <MenuIcon>
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      </MenuIcon>
                    }
                  />
                </span>
                <MenuIcon className="opacity-80">
                  <PanelIcon side={side} open />
                </MenuIcon>
                <span className="min-w-0 flex-1 truncate">{t(label)}</span>
              </Menu.CheckboxItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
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

/**
 * An icon of 16 by 16 in the menu. It takes the props of an `<svg>`, its
 * ref among them: drawn for the check of an item, base-ui needs the ref to
 * take the check away once the item is unticked.
 */
function MenuIcon({
  className = "",
  children,
  ...props
}: { className?: string; children: ReactNode } & ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
      className={`size-4 shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}
