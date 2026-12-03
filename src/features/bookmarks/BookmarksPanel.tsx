import type { Vault } from "@carbon-lattice/core";
import { useT } from "../i18n/i18n";
import { Tooltip } from "../../ui/Tooltip";
import { placeOf } from "../vault/place";
import type { BookmarksView } from "./use-bookmarks";
import { useBookmarkOrder } from "./use-bookmark-order";
import { BookmarkFilledIcon } from "../../ui/icons";
import { ErrorBanner } from "../../ui/ErrorBanner";
import { titleOf } from "../../lib/paths";

interface BookmarksPanelProps {
  vault: Vault;
  bookmarks: BookmarksView;
  /** The note open now, marked in the list. */
  activePath: string | null;
  /** Opens a bookmark, in a new tab if `newTab`. */
  onOpen: (path: string, newTab: boolean) => void;
}

/**
 * The bookmarks, in the order picked (`bookmarkSortPreference`), each
 * with where it is. A
 * click opens one; Ctrl+click and the middle button in a new tab. The
 * bookmark of a row takes it off the list.
 */
export function BookmarksPanel({
  vault,
  bookmarks,
  activePath,
  onOpen,
}: BookmarksPanelProps) {
  const t = useT();
  const paths = useBookmarkOrder(vault, bookmarks.paths);
  if (paths === null) return null;
  return (
    <div className="flex h-full flex-col">
      {bookmarks.error !== null && (
        <ErrorBanner message={bookmarks.error} onDismiss={bookmarks.dismiss} />
      )}
      {paths.length === 0 ? (
        <p className="px-3 py-4 text-center text-faint">
          {t("bookmarks.empty")}
        </p>
      ) : (
        <ul
          aria-label={t("shell.bookmarks")}
          className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-auto p-2"
        >
          {paths.map((path) => (
            <li
              key={path}
              className={`group flex cursor-default items-center gap-1 rounded-md py-1 pr-1 pl-2 select-none ${
                path === activePath ? "bg-selected" : "hover:bg-raise"
              }`}
              onClick={(event) => onOpen(path, event.ctrlKey || event.metaKey)}
              onAuxClick={(event) => {
                // The middle button opens it in a new tab.
                if (event.button !== 1) return;
                event.preventDefault();
                onOpen(path, true);
              }}
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left outline-none focus-visible:underline"
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  // The click of the row opens it; this is Ctrl+Enter.
                  if (event.ctrlKey || event.metaKey) {
                    event.preventDefault();
                    event.stopPropagation();
                    onOpen(path, true);
                  }
                }}
              >
                <span className="block truncate">{titleOf(path)}</span>
                <span className="block truncate text-small text-faint">
                  {placeOf(path, t)}
                </span>
              </button>
              <Tooltip label={t("bookmarks.remove")}>
                <button
                  type="button"
                  aria-label={t("bookmarks.remove")}
                  className="flex size-6 shrink-0 items-center justify-center rounded-sm text-muted opacity-0 outline-none group-hover:opacity-100 hover:bg-selected hover:text-fg focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-line-strong"
                  onClick={(event) => {
                    event.stopPropagation();
                    bookmarks.remove(path);
                  }}
                >
                  <BookmarkFilledIcon className="size-5" />
                </button>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
