/* The matches of a search in a note: the first one after a place, and how many. */
import { SearchQuery } from "@codemirror/search";
import type { EditorState } from "@codemirror/state";

/** Matches counted at most: past that, the count says "1000+". */
export const COUNT_LIMIT = 1000;

/** The first match at or after `from`, or else the first of all. */
export function firstMatch(
  state: EditorState,
  query: SearchQuery,
  from: number,
): { from: number; to: number } | null {
  const after = query.getCursor(state, from).next();
  if (!after.done) return after.value;
  const any = query.getCursor(state).next();
  return any.done ? null : any.value;
}

/**
 * How many matches the note has, up to `COUNT_LIMIT`, and which of them
 * is selected, counting from 1: `null` if none is.
 */
export function countMatches(
  state: EditorState,
  query: SearchQuery,
): { total: number; current: number | null } {
  const { from, to } = state.selection.main;
  const cursor = query.getCursor(state);
  let total = 0;
  let current: number | null = null;
  for (let next = cursor.next(); !next.done; next = cursor.next()) {
    total++;
    if (next.value.from === from && next.value.to === to) current = total;
    if (total >= COUNT_LIMIT) break;
  }
  return { total, current };
}
