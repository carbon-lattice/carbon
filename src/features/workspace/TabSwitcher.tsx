import { useEffect, useRef, type KeyboardEvent } from "react";
import { Shortcut } from "../commands/Shortcut";
import { AppDialog } from "../dialogs/AppDialog";
import { useT } from "../i18n/i18n";
import { Highlighted } from "../search/Highlighted";
import { ScrollArea } from "../ui/ScrollArea";
import { SCROLLBAR_ROOM } from "../ui/scrollbar-room";
import { entryLabel } from "../vault/place";
import type {
  TabSwitcher as Switcher,
  TabSwitcherRow,
} from "./use-tab-switcher";

/**
 * The tab switcher dialog, in the look of the quick switcher. The arrow
 * keys choose a row, Enter goes to it, Delete closes the tab chosen and
 * keeps the dialog open, with the focus in its field. Escape or a click
 * outside closes it.
 */
export function TabSwitcher({ switcher }: { switcher: Switcher }) {
  const t = useT();
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const { query, setQuery, rows, selected, select } = switcher;

  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  /**
   * Closes the tab of a row. The editor of the note shown next may take
   * the focus as it is made: it comes back to the field.
   */
  function closeRow(index: number) {
    switcher.closeRow(index);
    field.current?.focus();
    requestAnimationFrame(() => field.current?.focus());
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const count = rows.length;
    if (event.key === "ArrowDown" && count > 0) select((selected + 1) % count);
    else if (event.key === "ArrowUp" && count > 0) {
      select((selected - 1 + count) % count);
    } else if (event.key === "Enter" && count > 0) switcher.activate(selected);
    // On a note not open, Delete is the field's.
    else if (event.key === "Delete" && rows[selected]?.kind === "tab") {
      closeRow(selected);
    } else return;
    event.preventDefault();
  }

  const firstNote = rows.findIndex((row) => row.kind === "note");
  const hasTabs = rows.some((row) => row.kind === "tab");
  const tabChosen = rows[selected]?.kind === "tab";

  return (
    <AppDialog
      aria-label={t("tabSwitcher.label")}
      onClose={switcher.close}
      className="dialog-top w-full max-w-[min(560px,var(--cb-dialog-max-w))] overflow-hidden rounded-lg border border-line bg-bg shadow-dialog"
    >
      <input
        ref={field}
        autoFocus
        type="text"
        role="combobox"
        aria-expanded={rows.length > 0}
        aria-controls="tab-switcher-list"
        aria-activedescendant={
          rows.length > 0 ? `tab-switcher-row-${selected}` : undefined
        }
        aria-label={t("tabSwitcher.placeholder")}
        placeholder={t("tabSwitcher.placeholder")}
        spellCheck={false}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={onKeyDown}
        className="h-10 w-full border-b border-line bg-bg px-3 outline-none"
      />
      {rows.length === 0 ? (
        <p className="px-3 py-3 text-center text-small text-faint">
          {query.trim() === "" ? t("tabSwitcher.none") : t("tabSwitcher.empty")}
        </p>
      ) : (
        <ScrollArea className="max-h-[50vh]">
          <ul
            id="tab-switcher-list"
            ref={list}
            role="listbox"
            aria-label={t("tabSwitcher.label")}
            className={`py-1 ${SCROLLBAR_ROOM}`}
          >
            {hasTabs && <Heading>{t("tabSwitcher.tabs")}</Heading>}
            {rows.map((row, index) => (
              <Row
                key={rowKey(row)}
                row={row}
                index={index}
                selected={index === selected}
                heading={
                  index === firstNote ? t("tabSwitcher.notes") : undefined
                }
                closeLabel={
                  row.kind === "tab"
                    ? t("tabs.close", { name: entryLabel(row.tab.path) })
                    : ""
                }
                paneLabel={
                  row.kind === "tab" && row.tab.notes.length > 1
                    ? t("tabs.panes", { count: row.tab.notes.length })
                    : ""
                }
                onSelect={() => select(index)}
                onActivate={() => switcher.activate(index)}
                onClose={() => closeRow(index)}
              />
            ))}
          </ul>
        </ScrollArea>
      )}
      {/* What the keys do, as the rows have no buttons for it but a cross. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-3 py-1.5 text-small text-faint">
        <Hint keys="Enter">{t("tabSwitcher.go")}</Hint>
        <span className={tabChosen ? "" : "opacity-50"}>
          <Hint keys="Del">{t("tabSwitcher.close")}</Hint>
        </span>
      </div>
    </AppDialog>
  );
}

function rowKey(row: TabSwitcherRow): string {
  return row.kind === "tab" ? `tab:${row.tab.id}` : `note:${row.hit.path}`;
}

function Heading({ children }: { children: string }) {
  return (
    <li
      role="presentation"
      className="px-3 pt-1.5 pb-0.5 text-small text-faint"
    >
      {children}
    </li>
  );
}

function Hint({ keys, children }: { keys: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <Shortcut text={keys} />
      {children}
    </span>
  );
}

function Row({
  row,
  index,
  selected,
  heading,
  closeLabel,
  paneLabel,
  onSelect,
  onActivate,
  onClose,
}: {
  row: TabSwitcherRow;
  index: number;
  selected: boolean;
  /** A heading above the row: the first of the notes not open. */
  heading?: string;
  closeLabel: string;
  /** How many panes a split tab has; empty for one. */
  paneLabel: string;
  onSelect: () => void;
  onActivate: () => void;
  onClose: () => void;
}) {
  return (
    <>
      {heading !== undefined && <Heading>{heading}</Heading>}
      <li
        id={`tab-switcher-row-${index}`}
        role="option"
        aria-selected={selected}
        className={`group flex w-full items-center gap-2 px-3 py-1 text-left ${
          selected ? "bg-selected" : "hover:bg-raise"
        }`}
        onMouseMove={onSelect}
        onClick={onActivate}
        onAuxClick={(event) => {
          // The middle button closes a tab, as in the tab list.
          if (event.button !== 1) return;
          event.preventDefault();
          onClose();
        }}
      >
        {row.kind === "tab" ? (
          <>
            <span
              className={`min-w-0 flex-1 truncate ${
                row.shown ? "font-semibold text-fg" : ""
              }`}
            >
              {entryLabel(row.tab.path)}
            </span>
            {paneLabel !== "" && (
              <span className="shrink-0 text-small text-faint">
                {paneLabel}
              </span>
            )}
            <span className="max-w-1/3 shrink-0 truncate rounded-sm border border-line-strong bg-panel px-1 text-small text-faint">
              {folderOf(row.tab.path)}
            </span>
            <button
              type="button"
              tabIndex={-1}
              aria-label={closeLabel}
              className={`flex size-5 shrink-0 items-center justify-center rounded-sm text-faint group-hover:opacity-100 hover:bg-line-strong/50 hover:text-fg ${
                selected ? "" : "opacity-0"
              }`}
              // The field keeps the focus.
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => {
                event.stopPropagation();
                onClose();
              }}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </button>
          </>
        ) : (
          <>
            <span className="min-w-0 flex-1 truncate">
              <Highlighted
                text={row.hit.alias ?? row.hit.title}
                ranges={row.hit.matches}
                className="bg-transparent font-semibold text-fg"
              />
              {row.hit.alias !== undefined && (
                <span className="text-faint"> → {row.hit.title}</span>
              )}
            </span>
            <span className="max-w-1/2 shrink-0 truncate rounded-sm border border-line-strong bg-panel px-1 text-small text-faint">
              {folderOf(row.hit.path)}
            </span>
          </>
        )}
      </li>
    </>
  );
}

/** The folder of a note from the vault root: "/projects", "/" for the root. */
function folderOf(path: string): string {
  const slash = path.lastIndexOf("/");
  return `/${slash === -1 ? "" : path.slice(0, slash)}`;
}
