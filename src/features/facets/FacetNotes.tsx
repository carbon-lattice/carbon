import type { NotePath } from "@carbon-lattice/core";
import { useT } from "../i18n/i18n";
import { titleOf } from "../../lib/paths";
import { CloseIcon } from "../../ui/icons";
import { Tooltip } from "../../ui/Tooltip";

/** A note of the list, with what it has of the key, if anything. */
export interface FacetNote {
  path: NotePath;
  /** Shown at the right of its name, as the value of a property. */
  detail?: string;
}

/** The notes as they load. */
export type FacetNotesState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; notes: readonly FacetNote[] };

/**
 * The notes of the tag or the property picked, below the list of them:
 * a title with a close button, then each note by its name, opened with a
 * click (in a new tab with Ctrl, Cmd or the middle button).
 */
export function FacetNotes({
  title,
  titleTooltip,
  notes,
  failedText,
  emptyText,
  onClose,
  onOpen,
}: {
  title: string;
  /** What the title says in full, as the tag with its `#`. */
  titleTooltip?: string;
  notes: FacetNotesState;
  failedText: (reason: string) => string;
  emptyText: string;
  onClose: () => void;
  onOpen: (path: NotePath, newTab: boolean) => void;
}) {
  const t = useT();
  const heading = (
    <span className="truncate text-small font-semibold">{title}</span>
  );
  return (
    <section
      aria-label={title}
      className="flex max-h-[50%] shrink-0 flex-col border-t border-line"
    >
      <div className="flex h-7 shrink-0 items-center gap-2 pr-1 pl-3">
        {titleTooltip === undefined ? (
          heading
        ) : (
          <Tooltip label={titleTooltip}>{heading}</Tooltip>
        )}
        <Tooltip label={t("common.close")}>
          <button
            type="button"
            aria-label={t("common.close")}
            className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-sm text-faint hover:bg-raise hover:text-fg"
            onClick={onClose}
          >
            <CloseIcon className="size-3.5" />
          </button>
        </Tooltip>
      </div>
      <div className="min-h-0 flex-1 overflow-auto pb-1">
        {notes.status === "error" ? (
          <p className="px-3 py-1 text-small text-danger">
            {failedText(notes.message)}
          </p>
        ) : notes.status === "ready" && notes.notes.length === 0 ? (
          <p className="px-3 py-1 text-small text-faint">{emptyText}</p>
        ) : notes.status === "ready" ? (
          <ul>
            {notes.notes.map(({ path, detail = "" }) => (
              <li key={path}>
                <Tooltip label={detail === "" ? path : `${path}: ${detail}`}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-3 py-0.5 text-left text-muted hover:bg-raise hover:text-fg"
                    onClick={(event) =>
                      onOpen(path, event.ctrlKey || event.metaKey)
                    }
                    onAuxClick={(event) => {
                      // The middle button opens a note in a new tab.
                      if (event.button === 1) onOpen(path, true);
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {titleOf(path)}
                    </span>
                    {detail !== "" && (
                      <span className="max-w-[50%] shrink-0 truncate text-small text-faint">
                        {detail}
                      </span>
                    )}
                  </button>
                </Tooltip>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
