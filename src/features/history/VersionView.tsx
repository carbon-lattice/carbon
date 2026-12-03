import type { NotePath, Vault } from "@carbon-lattice/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../i18n/i18n";
import { errorText } from "../i18n/error-text";
import { useClipboard } from "../editor/clipboard";
import { sessionFor } from "../editor/note-session";
import { ErrorBanner } from "../../ui/ErrorBanner";
import { IconButton } from "../../ui/IconButton";
import { ScrollArea } from "../../ui/ScrollArea";
import { Tooltip } from "../../ui/Tooltip";
import { barButton, solidButton, textButton } from "../../ui/button-styles";
import {
  BookmarkIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  MoveDownIcon,
  MoveUpIcon,
  RenameIcon,
  TrashIcon,
  VersionsIcon,
} from "../../ui/icons";
import {
  closeVersion,
  compareWith,
  showVersion,
  type VersionCompare,
  type VersionPreview,
} from "./history-preview";
import { useNoteHistory } from "./use-note-history";
import { useVersionFormat } from "./version-format";
import { versionDiffView } from "./version-diff";
import { ChangeCounts } from "./ChangeCounts";
import { LabelForm } from "./LabelForm";

/** The texts a version is shown with. */
interface Shown {
  /** The version they are for, and what it is compared with. */
  key: string;
  /** The text of the version. */
  version: string;
  /** What the editor shows, and what it is compared with. */
  text: string;
  original: string;
  /**
   * Compared with the note as it is now: each changed part can be put
   * back into the note as the version has it.
   */
  restorable: boolean;
}

/**
 * A version of a note, in the pane of the note in place of its text: what
 * it changed from the version before it, or how it differs from the note
 * as it is now, in the source of the note. Above it, when it was saved,
 * the versions before and after it, and what can be done with it: put it
 * back, copy its text, name it, delete it. Escape goes back to the note.
 */
export function VersionView({
  vault,
  path,
  preview,
}: {
  vault: Vault;
  path: NotePath;
  preview: VersionPreview;
}) {
  const t = useT();
  const format = useVersionFormat();
  const clipboard = useClipboard();
  const history = useNoteHistory(vault, path);
  const versions = history.status === "ready" ? history.versions : null;
  const at = versions?.findIndex((v) => v.id === preview.id) ?? -1;
  const version = versions !== null && at !== -1 ? versions[at] : null;
  const previous = versions?.[at + 1] ?? null;
  const newer = at > 0 ? (versions?.[at - 1] ?? null) : null;
  const { compare } = preview;
  const versionId = version?.id ?? null;
  const versionHash = version?.hash ?? null;
  const previousId = previous?.id ?? null;
  const key = `${versionId}:${versionHash}:${compare}:${previousId}`;

  const [shown, setShown] = useState<Shown | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const host = useRef<HTMLDivElement>(null);

  // Deleted or thinned out meanwhile: back to the note.
  useEffect(() => {
    if (versions !== null && version === null) closeVersion();
  }, [versions, version]);

  useEffect(() => {
    if (versionId === null) return;
    let current = true;
    const other =
      compare === "current"
        ? Promise.resolve(sessionFor(vault, path).text)
        : previousId === null
          ? Promise.resolve("")
          : vault.history.text(previousId);
    Promise.all([vault.history.text(versionId), other]).then(
      ([text, otherText]) => {
        if (!current) return;
        setShown(
          compare === "current"
            ? {
                key,
                version: text,
                text: otherText,
                original: text,
                restorable: true,
              }
            : {
                key,
                version: text,
                text,
                original: otherText,
                restorable: false,
              },
        );
      },
      (reason: unknown) => {
        if (current) setError(errorText(reason));
      },
    );
    return () => {
      current = false;
    };
  }, [vault, path, versionId, previousId, compare, key]);

  /**
   * A part of the version put back into the note, from the comparison
   * with the note as it is now: `text` is the note with it. One save after
   * another, each a version of its own, so each can be undone.
   */
  const saving = useRef(Promise.resolve());
  const restoreChunk = useCallback(
    (text: string) => {
      saving.current = saving.current
        .then(() => sessionFor(vault, path).restore(text))
        .catch((reason: unknown) =>
          setError(t("history.restoreFailed", { reason: errorText(reason) })),
        );
    },
    [vault, path, t],
  );

  const unchanged = t("history.unchangedLines");
  const chunkLabel = t("history.restoreChunk");
  const chunkTitle = t("history.restoreChunkTitle");
  useEffect(() => {
    const parent = host.current;
    if (parent === null || shown === null) return;
    const view = versionDiffView(
      parent,
      shown.text,
      shown.original,
      unchanged,
      shown.restorable
        ? {
            label: chunkLabel,
            title: chunkTitle,
            onRestore: restoreChunk,
          }
        : null,
    );
    return () => view.destroy();
  }, [shown, unchanged, chunkLabel, chunkTitle, restoreChunk]);

  // Another version: its own name is edited, if any.
  const [namingFor, setNamingFor] = useState(preview.id);
  if (namingFor !== preview.id) {
    setNamingFor(preview.id);
    setNaming(false);
  }

  // Escape goes back to the note from anywhere, the list of versions too,
  // unless something nearer took it, as a menu or the name field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || naming) return;
      event.preventDefault();
      closeVersion();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [naming]);

  if (version === null) return null;
  const ready = shown !== null && shown.key === key;

  const restore = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      await sessionFor(vault, path).restore(shown.version);
      closeVersion();
    } catch (reason) {
      setError(t("history.restoreFailed", { reason: errorText(reason) }));
    } finally {
      setBusy(false);
    }
  };

  const copy = () => {
    if (!ready) return;
    clipboard.writeText(shown.version).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      (reason: unknown) => setError(errorText(reason)),
    );
  };

  const remove = () => {
    const next = newer ?? previous;
    vault.history.remove(version.id).then(
      () => (next === null ? closeVersion() : showVersion(path, next.id)),
      (reason: unknown) => setError(errorText(reason)),
    );
  };

  const rename = (label: string) => {
    setNaming(false);
    vault.history
      .rename(version.id, label === "" ? null : label)
      .catch((reason: unknown) => setError(errorText(reason)));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mx-3 mt-1 flex shrink-0 flex-col gap-1.5 rounded-lg border border-line bg-panel px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <VersionsIcon className="size-4.5 shrink-0 text-muted" />
          <div className="flex min-w-0 flex-1 items-baseline gap-2">
            <span className="truncate font-medium">
              {t("history.versionOf", { date: format.full(version.time) })}
            </span>
            <span className="truncate text-small text-muted">
              {format.source(version.source)}
            </span>
            <ChangeCounts version={version} />
          </div>
          <IconButton
            label={t("history.newer")}
            icon={MoveUpIcon}
            className={barButton}
            disabled={newer === null}
            onClick={() => newer !== null && showVersion(path, newer.id)}
          />
          <IconButton
            label={t("history.older")}
            icon={MoveDownIcon}
            className={barButton}
            disabled={previous === null}
            onClick={() => previous !== null && showVersion(path, previous.id)}
          />
          <IconButton
            label={t("history.close")}
            shortcut="Esc"
            icon={CloseIcon}
            className={barButton}
            onClick={closeVersion}
          />
        </div>
        {naming ? (
          <LabelForm
            initial={version.label ?? ""}
            placeholder={t("history.labelPlaceholder")}
            onDone={rename}
            onCancel={() => setNaming(false)}
          />
        ) : (
          version.label !== null && (
            <div className="flex min-w-0 items-center gap-1 text-small font-medium">
              <BookmarkIcon className="size-3.5 shrink-0 text-muted" />
              <span className="truncate">{version.label}</span>
            </div>
          )
        )}
        <div className="flex flex-wrap items-center gap-1">
          <CompareSwitch value={compare} onChange={compareWith} />
          <div className="flex-1" />
          <IconButton
            label={t(
              version.label === null ? "history.name" : "history.rename",
            )}
            icon={RenameIcon}
            className={barButton}
            onClick={() => setNaming(true)}
          />
          <IconButton
            label={t("history.delete")}
            icon={TrashIcon}
            className={`${barButton} hover:text-danger`}
            onClick={remove}
          />
          <IconButton
            label={t(copied ? "history.copied" : "history.copy")}
            icon={copied ? CheckIcon : CopyIcon}
            className={barButton}
            disabled={!ready}
            onClick={copy}
          />
          <button
            type="button"
            className={`${solidButton} ml-1 disabled:opacity-50`}
            disabled={!ready || busy}
            onClick={() => void restore()}
          >
            {t("history.restore")}
          </button>
        </div>
      </div>
      {error !== null && (
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
      )}
      <ScrollArea
        autoHide
        rootClassName="flex-1"
        contentClassName="relative flex shrink-0 grow flex-col"
        className="flex flex-1 flex-col"
      >
        <div ref={host} className="flex flex-1 flex-col pt-4" />
      </ScrollArea>
    </div>
  );
}

/** What the version is compared with: two buttons, one of them pressed. */
function CompareSwitch({
  value,
  onChange,
}: {
  value: VersionCompare;
  onChange: (value: VersionCompare) => void;
}) {
  const t = useT();
  const options: { value: VersionCompare; label: string; hint: string }[] = [
    {
      value: "previous",
      label: t("history.compare.previous"),
      hint: t("history.compare.previousHint"),
    },
    {
      value: "current",
      label: t("history.compare.current"),
      hint: t("history.compare.currentHint"),
    },
  ];
  return (
    <div role="group" className="flex items-center gap-2">
      <span className="text-small text-muted">{t("history.compare")}</span>
      <div className="flex rounded-md bg-raise p-0.5">
        {options.map((option) => (
          <Tooltip key={option.value} label={option.hint}>
            <button
              type="button"
              aria-pressed={value === option.value}
              className={`${textButton} h-6 text-small ${
                value === option.value
                  ? "bg-panel text-fg shadow-sm hover:bg-panel"
                  : ""
              }`}
              onClick={() => onChange(option.value)}
            >
              {option.label}
            </button>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}
