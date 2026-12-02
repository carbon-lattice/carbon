import { Menu } from "@base-ui/react/menu";
import { useT } from "../i18n/i18n";
import { menuIcons } from "../ui/menu-icons";
import { Tooltip } from "../ui/Tooltip";

const item =
  "flex h-7 cursor-default items-center gap-2 rounded-sm px-2 whitespace-nowrap outline-none select-none data-highlighted:bg-raise data-disabled:text-faint";

/**
 * "More" at the right end of the bar above a note: three dots, one above
 * another, and a menu of what can be done with the note besides: "Export
 * to PDF", greyed out, planned and not made yet, and at the end, apart,
 * "Move to trash".
 */
export function NoteMoreMenu({ onDelete }: { onDelete: () => void }) {
  const t = useT();
  return (
    <Menu.Root>
      <Tooltip label={t("editor.more")}>
        <Menu.Trigger
          aria-label={t("editor.more")}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-100 hover:bg-selected hover:text-fg data-popup-open:bg-selected data-popup-open:text-fg"
        >
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className="size-5"
            fill="currentColor"
          >
            {/* Three dots one above another. */}
            <circle cx="8" cy="3.5" r="1.1" />
            <circle cx="8" cy="8" r="1.1" />
            <circle cx="8" cy="12.5" r="1.1" />
          </svg>
        </Menu.Trigger>
      </Tooltip>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-50 outline-none"
        >
          <Menu.Popup
            // Not back to the button: closed by Escape, base-ui would draw
            // its focus ring on it.
            finalFocus={false}
            className="w-max min-w-56 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none"
          >
            <Menu.Item disabled className={item}>
              <svg
                viewBox="0 0 16 16"
                aria-hidden="true"
                className="size-4.5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {/* A page with an arrow down out of it. */}
                <path d="M9 1.5H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V5.5zM9 1.5v4h4M8 7.5v4.5M6 10l2 2 2-2" />
              </svg>
              <span className="flex-1">{t("editor.exportPdf")}</span>
            </Menu.Item>
            <Menu.Separator className="mx-1 my-1 h-px bg-line" />
            <Menu.Item className={`${item} text-danger`} onClick={onDelete}>
              <svg
                viewBox="0 0 16 16"
                aria-hidden="true"
                className="size-4.5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {menuIcons.delete}
              </svg>
              <span className="flex-1">{t("tree.delete")}</span>
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
