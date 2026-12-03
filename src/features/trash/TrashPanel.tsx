import type { TrashItem, Vault } from "@carbon-lattice/core";
import { useMemo, useRef } from "react";
import { useLanguage, useT } from "../i18n/i18n";
import { Tooltip } from "../../ui/Tooltip";
import { nameOf } from "../../lib/paths";
import { placeOf } from "../vault/place";
import { canPreview, type TrashConfirm, type TrashView } from "./use-trash";
import { TrashPreview } from "./TrashPreview";
import { sortTrash, trashSortPreference } from "./trash-sort";
import { ErrorBanner } from "../../ui/ErrorBanner";
import { QuestionButton, QuestionDialog } from "../../ui/dialog/QuestionDialog";
import { CloseIcon, RestoreIcon, type IconComponent } from "../../ui/icons";

/**
 * The trash of the vault: what was deleted, in the order picked
 * (`trashSortPreference`, the latest first at first), each with
 * where it was and when it went. An item can be put back where it was or
 * taken out of the trash, and the whole trash emptied: what is taken out
 * goes to the system trash or is deleted for good, as asked each time.
 * A note or an image opens to be read with a click (`TrashPreview`).
 */
export function TrashPanel({
  vault,
  trash,
}: {
  vault: Vault;
  trash: TrashView;
}) {
  const t = useT();
  const language = useLanguage();
  const when = useMemo(
    () =>
      new Intl.DateTimeFormat(language, {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [language],
  );
  const { list } = trash;
  const sort = trashSortPreference.use();
  const items = useMemo(
    () => (list.status === "ready" ? sortTrash(list.items, sort) : []),
    [list, sort],
  );
  if (list.status === "loading") return null;
  if (list.status === "error") {
    return (
      <p className="px-3 py-2 text-small text-danger">
        {t("trash.failed", { reason: list.message })}
      </p>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <Notice trash={trash} />
      {trash.confirm !== null && (
        <ConfirmDialog trash={trash} confirm={trash.confirm} />
      )}
      {trash.preview !== null && (
        <TrashPreview
          vault={vault}
          item={trash.preview}
          onRestore={() => {
            const item = trash.preview;
            trash.closePreview();
            if (item !== null) trash.restore(item);
          }}
          onClose={trash.closePreview}
        />
      )}
      {list.items.length === 0 ? (
        <p className="px-3 py-4 text-center text-faint">{t("trash.empty")}</p>
      ) : (
        <>
          <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-2 pb-1 text-small text-faint">
            <span>{t("trash.count", { count: list.items.length })}</span>
            <button
              type="button"
              className="rounded-sm px-1 text-muted hover:bg-raise hover:text-danger"
              onClick={trash.askEmpty}
            >
              {t("trash.emptyAll")}
            </button>
          </div>
          <ul
            aria-label={t("shell.trash")}
            className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-auto px-2 pb-2"
          >
            {items.map((item) => (
              <li
                key={item.id}
                className="group flex items-center gap-1 rounded-md py-1 pr-1 pl-2 hover:bg-raise"
              >
                <ItemText
                  label={labelOf(item)}
                  muted={item.kind === "file"}
                  details={`${placeOf(item.path, t)} · ${when.format(item.deletedAt)}`}
                  onOpen={canPreview(item) ? () => trash.open(item) : undefined}
                />
                <RowButton
                  label={t("trash.restore")}
                  onClick={() => trash.restore(item)}
                  icon={RestoreIcon}
                />
                <RowButton
                  label={t("trash.discard")}
                  danger
                  onClick={() => trash.askRemove(item)}
                  icon={CloseIcon}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/**
 * The name of an item and where it was, a button that opens it to read
 * when it can be (a note or an image), plain text otherwise.
 */
function ItemText({
  label,
  muted,
  details,
  onOpen,
}: {
  label: string;
  muted: boolean;
  details: string;
  onOpen?: () => void;
}) {
  const content = (
    <>
      <span className={`block truncate ${muted ? "text-muted" : ""}`}>
        {label}
      </span>
      <span className="block truncate text-small text-faint">{details}</span>
    </>
  );
  if (onOpen === undefined) {
    return <div className="min-w-0 flex-1">{content}</div>;
  }
  return (
    <button
      type="button"
      className="min-w-0 flex-1 cursor-default text-left outline-none focus-visible:underline"
      onClick={onOpen}
    >
      {content}
    </button>
  );
}

/** A small button of a row, seen while the row is hovered or focused. */
function RowButton({
  label,
  danger = false,
  onClick,
  icon: ButtonIcon,
}: {
  label: string;
  danger?: boolean;
  onClick: () => void;
  icon: IconComponent;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        className={`flex size-6 shrink-0 items-center justify-center rounded-sm text-muted opacity-0 outline-none group-hover:opacity-100 hover:bg-selected focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-line-strong ${
          danger ? "hover:text-danger" : "hover:text-fg"
        }`}
        onClick={onClick}
      >
        <ButtonIcon className="size-5" strokeWidth={1.5} />
      </button>
    </Tooltip>
  );
}

/**
 * What to do with an item, or with everything, that leaves the trash: to
 * the system trash, which has the focus, or deleted for good. Laid out
 * over a blurred window, as the other dialogs; Escape or a click outside
 * keeps it all.
 */
function ConfirmDialog({
  trash,
  confirm,
}: {
  trash: TrashView;
  confirm: TrashConfirm;
}) {
  const t = useT();
  // The safe answer takes the focus, so a stray Enter deletes nothing for
  // good.
  const toSystem = useRef<HTMLButtonElement>(null);

  return (
    <QuestionDialog
      onClose={trash.cancel}
      initialFocus={toSystem}
      title={
        confirm.kind === "all"
          ? t("trash.emptyAll")
          : t("trash.discardTitle", { name: labelOf(confirm.item) })
      }
      text={t(
        confirm.kind === "all" ? "trash.confirmEmpty" : "trash.confirmDelete",
      )}
    >
      <QuestionButton onClick={trash.cancel}>
        {t("trash.cancel")}
      </QuestionButton>
      <QuestionButton
        ref={toSystem}
        kind="raised"
        onClick={() => trash.confirmed(true)}
      >
        {t("trash.toSystem")}
      </QuestionButton>
      <QuestionButton kind="danger" onClick={() => trash.confirmed(false)}>
        {t("trash.deleteForGood")}
      </QuestionButton>
    </QuestionDialog>
  );
}

/** What went wrong with the last action, until dismissed. */
function Notice({ trash }: { trash: TrashView }) {
  if (trash.error === null) return null;
  return <ErrorBanner message={trash.error} onDismiss={trash.dismiss} />;
}

/** How an item is named: a note without its `.md`, as in the file tree. */
function labelOf(item: TrashItem): string {
  const name = nameOf(item.path);
  return item.kind === "note" ? name.replace(/\.md$/i, "") : name;
}
