import type { NotePath, PropertyCount } from "@carbon-lattice/core";
import { useEffect, useMemo, useRef } from "react";
import { NameInput } from "../file-tree/NameInput";
import { useT } from "../i18n/i18n";
import { propertySortPreference, sortProperties } from "./property-sort";
import type { PropertiesView } from "./use-properties";
import { ErrorBanner } from "../../ui/ErrorBanner";
import { RenameContextMenu } from "../facets/RenameContextMenu";
import { FacetNotes } from "../facets/FacetNotes";

interface PropertiesPanelProps {
  properties: PropertiesView;
  /** Opens a note, in a new tab if `newTab`. */
  onOpen: (path: NotePath, newTab: boolean) => void;
}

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

  return (
    <div className="flex h-full flex-col">
      {properties.renameError !== null && (
        <ErrorBanner
          message={properties.renameError}
          onDismiss={properties.dismissRenameError}
        />
      )}
      <RenameContextMenu
        label={t("properties.rename")}
        onRename={properties.startRename}
        className="min-h-0 flex-1 overflow-auto py-1"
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
      </RenameContextMenu>
      {properties.selected !== null && (
        <FacetNotes
          title={t("properties.notesOf", { key: properties.selected })}
          notes={
            properties.notes.status === "ready"
              ? {
                  status: "ready",
                  notes: properties.notes.notes.map(({ path, value }) => ({
                    path,
                    detail: valueText(value),
                  })),
                }
              : properties.notes
          }
          failedText={(reason) => t("properties.failed", { reason })}
          emptyText={t("properties.noNotes")}
          onClose={() => properties.select(null)}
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
    <li data-key={key} role="option" aria-selected={selected}>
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
