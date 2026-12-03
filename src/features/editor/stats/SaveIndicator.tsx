import type { SaveState } from "@carbon-lattice/core";
import { useT } from "../../i18n/i18n";
import { Tooltip } from "../../../ui/Tooltip";
import { hiddenStatsPreference } from "../header/bar-parts";
import { Icon } from "../../../ui/icons";

interface SaveIndicatorProps {
  save: SaveState;
  onRetry: () => void;
  /** Opens the conflict question again. */
  onResolve: () => void;
}

const indicatorButton =
  "shrink-0 rounded-sm border border-line-strong px-1.5 hover:bg-raise";

/**
 * Tells whether the edits are on disk, at the start of the bar below the
 * note (`NoteStatsBar`). Never by color alone. That they are, or are
 * being saved, can be hidden from the menu of the bar.
 */
export function SaveIndicator({
  save,
  onRetry,
  onResolve,
}: SaveIndicatorProps) {
  const t = useT();
  // Hidden from the menu of the bar: only that all is well. A save that
  // failed and a conflict are told all the same.
  const showSaved = !hiddenStatsPreference.use().includes("save");
  if (save.status === "saved" || save.status === "unsaved") {
    if (!showSaved) return null;
    const saved = save.status === "saved";
    const label = t(saved ? "save.saved" : "save.unsaved");
    // A mark and a word, the mark told apart by its shape: a dot while
    // there are edits to save, a tick drawn in once they are on disk.
    return (
      <span role="status" className="flex shrink-0 items-center gap-1.5">
        {/* As wide for both, so the word does not move. */}
        <span className="flex size-3.5 items-center justify-center">
          {saved ? (
            <Icon key="saved" className="size-3.5" strokeWidth={1.5}>
              {/* Drawn in by its stroke (`cb-save-tick`). */}
              <path
                d="M3.5 8.5l3 3 6-7"
                pathLength={1}
                className="cb-save-tick"
              />
            </Icon>
          ) : (
            <span
              key="unsaved"
              aria-hidden="true"
              className="cb-save-dot size-1.5 rounded-full bg-muted"
            />
          )}
        </span>
        {label}
      </span>
    );
  }
  if (save.status === "conflict") {
    return (
      <span role="alert" className="flex min-w-0 items-center gap-2">
        <span className="truncate text-danger">{t("save.conflict")}</span>
        <button type="button" className={indicatorButton} onClick={onResolve}>
          {t("save.resolve")}
        </button>
      </span>
    );
  }
  return (
    <span role="alert" className="flex min-w-0 items-center gap-2">
      <Tooltip label={save.message}>
        <span className="truncate text-danger">
          {t("save.failed", { reason: save.message })}
        </span>
      </Tooltip>
      <button type="button" className={indicatorButton} onClick={onRetry}>
        {t("save.retry")}
      </button>
    </span>
  );
}
