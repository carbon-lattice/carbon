import { useEffect, useRef, type KeyboardEvent } from "react";
import { AppDialog } from "../../ui/dialog/AppDialog";
import { ScrollArea } from "../../ui/ScrollArea";
import { SCROLLBAR_ROOM } from "../../ui/scrollbar-room";
import { useT } from "../i18n/i18n";
import { Highlighted } from "../search/Highlighted";
import type { TemplatePicker as Picker } from "./use-template-picker";

/**
 * The list of templates to insert one from, in the look of the command
 * palette. The arrow keys choose a template, Enter picks it, Escape or a
 * click outside closes the list.
 */
export function TemplatePicker({ picker }: { picker: Picker }) {
  const t = useT();
  const list = useRef<HTMLUListElement>(null);
  const { query, setQuery, items, selected, select, pick } = picker;
  const count = items?.length ?? 0;

  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && count > 0) select((selected + 1) % count);
    else if (event.key === "ArrowUp" && count > 0) {
      select((selected - 1 + count) % count);
    } else if (event.key === "Enter" && items !== null && count > 0) {
      pick(items[selected]);
    } else return;
    event.preventDefault();
  }

  const empty =
    query.trim() !== ""
      ? t("templates.noMatch")
      : t("templates.none", { folder: picker.folder || "/" });

  return (
    <AppDialog
      aria-label={t("templates.pick")}
      onClose={picker.close}
      className="dialog-top w-full max-w-[min(560px,var(--cb-dialog-max-w))] overflow-hidden rounded-lg border border-line bg-bg shadow-dialog"
    >
      <input
        autoFocus
        type="text"
        role="combobox"
        aria-expanded={count > 0}
        aria-controls="template-list"
        aria-activedescendant={
          count > 0 ? `template-row-${selected}` : undefined
        }
        aria-label={t("templates.find")}
        placeholder={t("templates.find")}
        spellCheck={false}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={onKeyDown}
        className="h-10 w-full border-b border-line bg-bg px-3 outline-none"
      />
      {items === null ? null : count === 0 ? (
        <p className="px-3 py-2 text-small text-faint">{empty}</p>
      ) : (
        <ScrollArea className="max-h-[50vh]">
          <ul
            id="template-list"
            ref={list}
            role="listbox"
            aria-label={t("templates.pick")}
            className={`py-1 ${SCROLLBAR_ROOM}`}
          >
            {items.map((item, index) => (
              <li
                key={item.path}
                id={`template-row-${index}`}
                role="option"
                aria-selected={index === selected}
                className={`truncate px-3 py-1 ${
                  index === selected ? "bg-selected" : "hover:bg-raise"
                }`}
                onMouseMove={() => select(index)}
                onClick={() => pick(item)}
              >
                <Highlighted
                  text={item.name}
                  ranges={item.matches}
                  className="bg-transparent font-semibold text-fg"
                />
              </li>
            ))}
          </ul>
        </ScrollArea>
      )}
    </AppDialog>
  );
}
