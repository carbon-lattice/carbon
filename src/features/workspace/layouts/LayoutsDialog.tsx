import { useState } from "react";
import { secondaryButton } from "../../../ui/button-styles";
import { AppDialog } from "../../../ui/dialog/AppDialog";
import { DialogHeader } from "../../../ui/dialog/DialogHeader";
import { IconButton } from "../../../ui/IconButton";
import { SyncIcon, TrashIcon } from "../../../ui/icons";
import { TruncatedText } from "../../../ui/TruncatedText";
import { useT } from "../../i18n/i18n";
import type { Layouts } from "./use-layouts";

/**
 * The saved layouts: a field that saves the tabs and panels as they are
 * under a name, and below it the ones saved. A click on one switches to
 * it; its buttons save the current layout over it, or delete it.
 */
export function LayoutsDialog({ layouts }: { layouts: Layouts }) {
  const t = useT();
  const { list, save, apply, remove, close } = layouts;
  const [typed, setTyped] = useState("");
  const name = typed.trim();
  const taken = list.some((layout) => layout.name === name);

  return (
    <AppDialog
      onClose={close}
      className="dialog-center flex h-fit max-h-[min(560px,var(--cb-dialog-max-h))] w-[480px] max-w-(--cb-dialog-max-w) flex-col overflow-hidden rounded-lg border border-line bg-bg shadow-dialog"
    >
      <DialogHeader title={t("layouts.title")} />
      <form
        className="flex shrink-0 items-center gap-2 border-b border-line p-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (name === "") return;
          save(name);
          setTyped("");
        }}
      >
        <input
          value={typed}
          placeholder={t("layouts.name")}
          aria-label={t("layouts.name")}
          spellCheck={false}
          className="h-7 min-w-0 flex-1 rounded-md border border-line-strong bg-panel px-2 outline-none"
          onChange={(event) => setTyped(event.target.value)}
        />
        <button
          type="submit"
          className={secondaryButton}
          disabled={name === ""}
        >
          {t(taken ? "layouts.replace" : "layouts.save")}
        </button>
      </form>
      {list.length === 0 ? (
        <p className="px-4 py-8 text-center text-muted">{t("layouts.empty")}</p>
      ) : (
        <ul className="flex min-h-0 flex-col gap-0.5 overflow-auto p-1.5">
          {list.map((layout) => (
            <li
              key={layout.id}
              className="flex shrink-0 items-center gap-0.5 rounded-md pr-1 hover:bg-raise"
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left outline-none"
                onClick={() => apply(layout)}
              >
                <TruncatedText text={layout.name} side="top" />
                <span className="ml-auto shrink-0 text-small text-faint">
                  {t("layouts.tabs", { count: layout.workspace.tabs.length })}
                </span>
              </button>
              <IconButton
                label={t("layouts.update")}
                icon={SyncIcon}
                onClick={() => save(layout.name)}
              />
              <IconButton
                label={t("layouts.delete")}
                icon={TrashIcon}
                onClick={() => remove(layout)}
              />
            </li>
          ))}
        </ul>
      )}
    </AppDialog>
  );
}
