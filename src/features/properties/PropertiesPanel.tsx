import { ContextMenu } from "@base-ui/react/context-menu";
import type { NotePath, PropertyCount } from "@carbon/core";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { NameInput } from "../file-tree/NameInput";
import { useT } from "../i18n/i18n";
import { MenuItemBody } from "../ui/MenuItemBody";
import { Tooltip } from "../ui/Tooltip";
import { propertySortPreference, sortProperties } from "./property-sort";
import type { PropertiesView } from "./use-properties";

interface PropertiesPanelProps {
  properties: PropertiesView;
  /** Opens a note, in a new tab if `newTab`. */
  onOpen: (path: NotePath, newTab: boolean) => void;
}

const menuItem =
  "flex h-7 cursor-default items-center gap-2 rounded-sm px-2 outline-none select-none data-highlighted:bg-raise";

/**
 * The properties of the vault, the keys of the frontmatter of its notes,
 * each with the number of its notes, in the order picked
 * (`propertySortPreference`). A click on one lists its notes below, each
 * with its value there. The right button, or F2, renames it in every note.
 * As the tags panel (`TagsPanel`), without the nesting.
 */
export function PropertiesPanel({ properties, onOpen }: PropertiesPanelProps) {
  const t = useT();
  const { list } = properties;
  /** The property the menu of the right button is for. */
  const [menuKey, setMenuKey] = useState<string | null>(null);
  /** Rename from the menu: started once the menu is shut and gives up
   * the focus, or the field would lose it at once. */
  const pendingRename = useRef<string | null>(null);
  const sort = propertySortPreference.use();
  const sorted = useMemo(
    () =>
      list.status === "ready" ? sortProperties(list.properties, sort) : [],
    [list, sort],
  );
  if (list.status === "loading") return null;
  if (list.status === "error") {
    return (
      <p className="px-3 py-2 text-small text-danger">
        {t("properties.failed", { reason: list.message })}
      </p>
    );
  }

  function onContextMenu(event: MouseEvent<HTMLDivElement>) {
    const row =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-property]")
        : null;
    setMenuKey(row?.dataset.property ?? null);
    pendingRename.current = null;
  }

  return (
    <div className="flex h-full flex-col">
      {properties.renameError !== null && (
        <div
          role="alert"
          className="flex shrink-0 items-start gap-2 border-b border-line px-3 py-2 text-small text-danger"
        >
          <p className="min-w-0 flex-1">{properties.renameError}</p>
          <button
            type="button"
            className="shrink-0 text-faint hover:text-fg"
            onClick={properties.dismissRenameError}
          >
            {t("common.dismiss")}
          </button>
        </div>
      )}
      <ContextMenu.Root
        onOpenChangeComplete={(open) => {
          const key = pendingRename.current;
          pendingRename.current = null;
          if (!open && key !== null) {
            setTimeout(() => properties.startRename(key), 0);
          }
        }}
      >
        <ContextMenu.Trigger
          className="min-h-0 flex-1 overflow-auto py-1"
          onContextMenu={onContextMenu}
        >
          {list.partial && (
            <p role="status" className="px-3 pb-1 text-small text-faint">
              {t("properties.partial")}
            </p>
          )}
          {sorted.length === 0 ? (
            <p className="px-3 py-1 text-small text-faint">
              {t("properties.empty")}
            </p>
          ) : (
            <ul role="listbox" aria-label={t("shell.properties")}>
              {sorted.map((property) => (
                <PropertyRow
                  key={property.key}
                  property={property}
                  properties={properties}
                />
              ))}
            </ul>
          )}
        </ContextMenu.Trigger>
        {menuKey !== null && (
          <ContextMenu.Portal>
            <ContextMenu.Positioner className="z-50 outline-none">
              <ContextMenu.Popup
                finalFocus={() => pendingRename.current === null}
                className="min-w-44 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none"
              >
                <ContextMenu.Item
                  className={menuItem}
                  onClick={() => {
                    pendingRename.current = menuKey;
                  }}
                >
                  <MenuItemBody icon="rename" keys="F2">
                    {t("properties.rename")}
                  </MenuItemBody>
                </ContextMenu.Item>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        )}
      </ContextMenu.Root>
      {properties.selected !== null && (
        <PropertyNotes
          propertyKey={properties.selected}
          properties={properties}
          onOpen={onOpen}
        />
      )}
    </div>
  );
}

function PropertyRow({
  property: { key, count },
  properties,
}: {
  property: PropertyCount;
  properties: PropertiesView;
}) {
  const t = useT();
  const selected = properties.selected === key;
  const renaming = properties.renaming === key;
  const name = useRef<HTMLButtonElement>(null);
  const { focusKey, focused } = properties;
  const takesFocus = !renaming && focusKey === key;
  useEffect(() => {
    if (!takesFocus || name.current === null) return;
    name.current.focus();
    focused();
  }, [takesFocus, focused]);
  return (
    <li data-property={key} role="option" aria-selected={selected}>
      <div
        // The focus shows on the whole row, as in the tags.
        className={`flex h-6 items-center gap-2 pr-3 pl-3 has-focus-ring:outline-1 has-focus-ring:-outline-offset-1 has-focus-ring:outline-line-strong ${
          selected ? "bg-selected text-fg" : "text-muted hover:bg-raise"
        }`}
      >
        {renaming ? (
          <NameInput
            label={t("properties.newName", { key })}
            initial={key}
            onCommit={(text) => properties.commitRename(key, text)}
            onCancel={properties.cancelRename}
          />
        ) : (
          <button
            ref={name}
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none hover:text-fg"
            onClick={() => properties.select(selected ? null : key)}
            onKeyDown={(event) => {
              if (event.key === "F2") {
                event.preventDefault();
                properties.startRename(key);
              }
            }}
          >
            <span className="truncate">{key}</span>
            <span className="ml-auto shrink-0 text-small text-faint tabular-nums">
              {count}
            </span>
          </button>
        )}
      </div>
    </li>
  );
}

/** The notes of the picked property, below the list, with their values. */
function PropertyNotes({
  propertyKey: key,
  properties,
  onOpen,
}: {
  propertyKey: string;
  properties: PropertiesView;
  onOpen: (path: NotePath, newTab: boolean) => void;
}) {
  const t = useT();
  const { notes } = properties;
  return (
    <section
      aria-label={t("properties.notesOf", { key })}
      className="flex max-h-[50%] shrink-0 flex-col border-t border-line"
    >
      <div className="flex h-7 shrink-0 items-center gap-2 pr-1 pl-3">
        <span className="truncate text-small font-semibold">
          {t("properties.notesOf", { key })}
        </span>
        <Tooltip label={t("common.close")}>
          <button
            type="button"
            aria-label={t("common.close")}
            className="ml-auto flex size-5 shrink-0 items-center justify-center rounded-sm text-faint hover:bg-raise hover:text-fg"
            onClick={() => properties.select(null)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5">
              <path
                d="M4 4l8 8M12 4l-8 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </Tooltip>
      </div>
      <div className="min-h-0 flex-1 overflow-auto pb-1">
        {notes.status === "error" ? (
          <p className="px-3 py-1 text-small text-danger">
            {t("properties.failed", { reason: notes.message })}
          </p>
        ) : notes.status === "ready" && notes.notes.length === 0 ? (
          <p className="px-3 py-1 text-small text-faint">
            {t("properties.noNotes")}
          </p>
        ) : notes.status === "ready" ? (
          <ul>
            {notes.notes.map(({ path, value }) => {
              const text = valueText(value);
              return (
                <li key={path}>
                  <Tooltip label={text === "" ? path : `${path}: ${text}`}>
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
                      {text !== "" && (
                        <span className="max-w-[50%] shrink-0 truncate text-small text-faint">
                          {text}
                        </span>
                      )}
                    </button>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

/** A value as a line of text: a list as its items apart by commas. */
function valueText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return value
      .map(valueText)
      .filter((item) => item !== "")
      .join(", ");
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** The name of a note without its folder and `.md`. */
function titleOf(path: NotePath): string {
  return path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
}
