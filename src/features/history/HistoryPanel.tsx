import type { NotePath, NoteVersion, Vault } from "@carbon-lattice/core";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useLanguage, useT } from "../i18n/i18n";
import { errorText } from "../i18n/error-text";
import { sessionFor } from "../editor/note-session";
import { ErrorBanner } from "../../ui/ErrorBanner";
import { textButton } from "../../ui/button-styles";
import { BookmarkIcon } from "../../ui/icons";
import { showVersion, useVersionPreview } from "./history-preview";
import { useNoteHistory } from "./use-note-history";
import { dayGroups } from "./version-days";
import { useVersionFormat } from "./version-format";
import { ChangeCounts } from "./ChangeCounts";
import { LabelForm } from "./LabelForm";

/**
 * The history of the open note, in the right panel: its versions by day,
 * the newest first, each with its time, what made it and how many lines
 * it changed. A click, or the arrow keys, shows a version in the pane of
 * the note (`VersionView`), compared with the one before it or with the
 * note as it is now. The note as it is now can be kept as a named version,
 * which is never thinned out.
 */
export function HistoryPanel({
  vault,
  path,
}: {
  vault: Vault;
  path: NotePath;
}) {
  const t = useT();
  const history = useNoteHistory(vault, path);
  const preview = useVersionPreview();
  const selected = preview?.path === path ? preview.id : null;
  const list = useRef<HTMLUListElement>(null);
  const [naming, setNaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveNamed = (label: string) => {
    setNaming(false);
    const session = sessionFor(vault, path);
    // The edits not saved yet are in the editor, and so in the version.
    vault.history.save(path, session.text, label).catch((reason: unknown) => {
      setError(errorText(reason));
    });
  };

  if (history.status === "loading") return null;
  if (history.status === "error") {
    return (
      <p className="px-3 py-2 text-small text-danger">
        {t("history.failed", { reason: history.message })}
      </p>
    );
  }
  const { versions } = history;

  /** Up and down go to the next version in the list, and show it. */
  const onKeyDown = (event: KeyboardEvent) => {
    const step =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0 || versions.length === 0) return;
    event.preventDefault();
    const at = versions.findIndex((v) => v.id === selected);
    const next =
      at === -1 ? 0 : Math.min(versions.length - 1, Math.max(0, at + step));
    showVersion(path, versions[next].id);
    list.current
      ?.querySelector<HTMLElement>(`[data-version="${versions[next].id}"]`)
      ?.focus();
  };

  return (
    <div className="flex h-full flex-col">
      {error !== null && (
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
      )}
      <div className="flex shrink-0 items-center gap-2 px-3 pt-2 pb-1">
        {naming ? (
          <LabelForm
            placeholder={t("history.labelPlaceholder")}
            onDone={saveNamed}
            onCancel={() => setNaming(false)}
          />
        ) : (
          <button
            type="button"
            className={`${textButton} -ml-2 flex items-center gap-1.5`}
            onClick={() => setNaming(true)}
          >
            <BookmarkIcon className="size-4" />
            {t("history.saveVersion")}
          </button>
        )}
      </div>
      {versions.length === 0 ? (
        <p className="px-3 py-4 text-center text-faint">{t("history.empty")}</p>
      ) : (
        <ul
          ref={list}
          aria-label={t("shell.history")}
          className="flex min-h-0 flex-1 flex-col overflow-auto px-2 pb-2"
          onKeyDown={onKeyDown}
        >
          <VersionGroups
            versions={versions}
            selected={selected}
            onSelect={(id) => showVersion(path, id)}
          />
        </ul>
      )}
    </div>
  );
}

function VersionGroups({
  versions,
  selected,
  onSelect,
}: {
  versions: NoteVersion[];
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  const language = useLanguage();
  const format = useVersionFormat();
  const groups = useMemo(
    () => dayGroups(versions, language),
    [versions, language],
  );
  return groups.map((group) => (
    <li key={group.key} className="flex flex-col gap-0.5">
      <div className="px-2 pt-3 pb-1 text-small font-medium text-faint">
        {group.title}
      </div>
      <ul className="flex flex-col gap-0.5">
        {group.versions.map((version) => (
          <li key={version.id}>
            <button
              type="button"
              data-version={version.id}
              aria-current={version.id === selected ? "true" : undefined}
              className={`flex w-full cursor-default flex-col rounded-md px-2 py-1 text-left outline-none focus-visible:ring-1 focus-visible:ring-line-strong ${
                version.id === selected ? "bg-selected" : "hover:bg-raise"
              }`}
              onClick={() => onSelect(version.id)}
            >
              <span className="flex w-full items-baseline gap-2">
                <span className="tabular-nums">
                  {format.time(version.time)}
                </span>
                <span className="min-w-0 flex-1 truncate text-small text-muted">
                  {format.source(version.source)}
                </span>
                <ChangeCounts version={version} />
              </span>
              {version.label !== null && (
                <span className="flex w-full items-center gap-1 truncate text-small font-medium">
                  <BookmarkIcon className="size-3.5 shrink-0 text-muted" />
                  <span className="truncate">{version.label}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </li>
  ));
}
