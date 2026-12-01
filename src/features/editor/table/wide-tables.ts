import { Facet } from "@codemirror/state";
import { useMemo } from "react";
import { preference } from "../../settings/preference";
import { splitRow } from "./table-edit";

/**
 * Whether every drawn table takes the whole width of the note, however
 * few its columns. Off until turned on, from the menu of a table.
 */
export const wideTablesPreference = preference<boolean>(
  "carbon.note.wideTables",
  false,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);

/**
 * The tables stretched one by one, by note: the keys of their headers
 * (`tableKey`). Markdown has no width of a table, so it is kept on this
 * device, not in the note.
 */
export const wideTableListPreference = preference<
  Readonly<Record<string, readonly string[]>>
>(
  "carbon.note.wideTableList",
  {},
  (stored) => {
    try {
      const value: unknown = JSON.parse(stored);
      if (typeof value !== "object" || value === null) return undefined;
      const list: Record<string, string[]> = {};
      for (const [path, keys] of Object.entries(value)) {
        if (Array.isArray(keys)) {
          list[path] = keys.filter((key) => typeof key === "string");
        }
      }
      return list;
    } catch {
      return undefined;
    }
  },
  (value) => JSON.stringify(value),
);

/**
 * What tells a table from the others of its note: the text of its header
 * cells. It holds while rows are added or the cells below are edited.
 */
export function tableKey(headerLine: string): string {
  return splitRow(headerLine)
    .cells.map((cell) => cell.trim())
    .join("|");
}

/** Stretches one table of a note, or puts it back as wide as its cells. */
export function setWideTable(path: string, key: string, wide: boolean): void {
  const list = wideTableListPreference.get();
  const keys = (list[path] ?? []).filter((other) => other !== key);
  if (wide) keys.push(key);
  const next = { ...list };
  if (keys.length > 0) next[path] = keys;
  else delete next[path];
  wideTableListPreference.set(next);
}

/** Which drawn tables of a note take its whole width. */
export interface WideTables {
  all: boolean;
  /** The keys of the tables stretched one by one (`tableKey`). */
  keys: readonly string[];
}

const NONE: WideTables = { all: false, keys: [] };

/** The wide tables of the note in the editor (`tablePreview`). */
export const wideTables = Facet.define<WideTables, WideTables>({
  combine: (values) => values[0] ?? NONE,
});

/** The wide tables of the note at `path` now. */
export function wideTablesOf(path: string | undefined): WideTables {
  const keys =
    path === undefined ? undefined : wideTableListPreference.get()[path];
  return { all: wideTablesPreference.get(), keys: keys ?? [] };
}

/** The wide tables of the note at `path`, kept up to date. */
export function useWideTables(path: string | undefined): WideTables {
  const all = wideTablesPreference.use();
  const list = wideTableListPreference.use();
  const keys = path === undefined ? undefined : list[path];
  return useMemo(() => ({ all, keys: keys ?? [] }), [all, keys]);
}
