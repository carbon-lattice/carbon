import { Facet } from "@codemirror/state";
import { useMemo } from "react";
import { preference } from "../../settings/preference";
import { splitRow } from "./table-edit";
import { parseKeyLists, toggleKey } from "./wide-tables";

/**
 * The columns of drawn tables kept to one line, by note: the keys of
 * their tables and headers (`columnKey`). Markdown has no such thing, so
 * it is kept on this device, not in the note.
 */
export const nowrapColumnPreference = preference<
  Readonly<Record<string, readonly string[]>>
>("carbon.note.nowrapColumns", {}, parseKeyLists, (value) =>
  JSON.stringify(value),
);

/**
 * What tells a column from the others of its note: the key of its table
 * (`tableKey`) and the text of its header cell. It holds while the
 * column is moved and its rows change. No cell holds a line break.
 */
export function columnKey(table: string, header: string): string {
  return `${table}\n${header.trim()}`;
}

/** The keys of the columns of a table, by its header line. */
export function columnKeys(table: string, headerLine: string): string[] {
  return splitRow(headerLine).cells.map((cell) => columnKey(table, cell));
}

/** Keeps the columns of `keys` to one line, or lets them wrap again. */
export function setNowrapColumns(
  path: string,
  keys: readonly string[],
  nowrap: boolean,
): void {
  let list = nowrapColumnPreference.get();
  for (const key of keys) list = toggleKey(list, path, key, nowrap);
  nowrapColumnPreference.set(list);
}

const NONE: readonly string[] = [];

/** The columns kept to one line in the note in the editor. */
export const nowrapColumns = Facet.define<readonly string[], readonly string[]>(
  { combine: (values) => values[0] ?? NONE },
);

/** The columns kept to one line in the note at `path` now. */
export function nowrapColumnsOf(path: string | undefined): readonly string[] {
  return (
    (path === undefined ? undefined : nowrapColumnPreference.get()[path]) ??
    NONE
  );
}

/** The columns kept to one line in the note at `path`, kept up to date. */
export function useNowrapColumns(path: string | undefined): readonly string[] {
  const list = nowrapColumnPreference.use();
  const keys = path === undefined ? undefined : list[path];
  return useMemo(() => keys ?? NONE, [keys]);
}
