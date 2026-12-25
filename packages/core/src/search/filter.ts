import { matchKey } from "../links/resolve";
import type { NotePath } from "../types";
import {
  isAll,
  isAny,
  isNot,
  matchOf,
  type Condition,
  type Expr,
  type PropertyCondition,
  type Query,
  type SourceCondition,
  type Text,
  type TextExpr,
} from "./query";

/** A condition as the index can check it. Keys are as `matchKey` has them. */
export type IndexCondition =
  /** An FTS5 query. */
  | { match: string }
  /** Text in the path key of the note. */
  | { inPath: string }
  /** Text in the name key of the note. */
  | { inName: string }
  /** The start of the key of a tag: any tag if empty. */
  | { tagStart: string }
  /** A property under one of `keys`, with one of `values`, as JSON. */
  | { keys: string[]; values: string[] | null }
  /** The note is one of these. */
  | { oneOf: NotePath[] };

export type IndexFilter = Expr<IndexCondition>;

/** The orders of the notes found. */
export type SearchSort =
  "relevance" | "name-asc" | "name-desc" | "modified-desc" | "modified-asc";

/** A search as the index runs it (`IndexStore.search`). */
export interface IndexQuery {
  /**
   * The FTS5 query that finds, ranks and highlights, or `null` to go
   * through the notes by `filters` alone.
   */
  match: string | null;
  filters: IndexFilter[];
}

/** What the index cannot answer alone: these are looked up first. */
export type LookedUp = PropertyCondition | SourceCondition;

export function isText(condition: Condition): condition is Text {
  return "words" in condition;
}

export function isLookedUp(condition: Condition): condition is LookedUp {
  return !(
    isText(condition) ||
    "path" in condition ||
    "file" in condition ||
    "tag" in condition
  );
}

/**
 * The search the index runs for `query`. What is text alone, at the top,
 * goes into the FTS5 query; the rest are filters. `lookedUp` gives the
 * answer to a condition the index has none for; for `null`, the filter it
 * is in is left out, so that the search finds too much, never too little.
 */
export function indexQuery(
  query: Query,
  lookedUp: (condition: LookedUp) => IndexFilter | null,
): IndexQuery {
  const parts = isAll(query) ? query.all : [query];
  const texts: TextExpr[] = [];
  const others: Query[] = [];
  for (const part of parts) {
    if (isTextOnly(part)) texts.push(part);
    else others.push(part);
  }
  let match: string | null = null;
  if (texts.length > 0) {
    match = matchOf(texts.length === 1 ? texts[0] : { all: texts });
    if (match === null) others.push(...texts);
  }

  const filterOf = (expr: Query): IndexFilter | null => {
    if (isAll(expr) || isAny(expr)) {
      const inside = (isAll(expr) ? expr.all : expr.any).map(filterOf);
      if (inside.includes(null)) return null;
      const known = inside as IndexFilter[];
      return isAll(expr) ? { all: known } : { any: known };
    }
    if (isNot(expr)) {
      const inside = filterOf(expr.not);
      return inside === null ? null : { not: inside };
    }
    if (isText(expr)) return { match: matchOf(expr) ?? "" };
    if ("path" in expr) return { inPath: matchKey(expr.path) };
    if ("file" in expr) {
      return { inName: matchKey(expr.file.replace(/\.md$/i, "")) };
    }
    if ("tag" in expr) return { tagStart: matchKey(expr.tag) };
    return lookedUp(expr);
  };
  return {
    match,
    filters: others.map(filterOf).filter((filter) => filter !== null),
  };
}

function isTextOnly(expr: Query): expr is TextExpr {
  if (isAll(expr)) return expr.all.every(isTextOnly);
  if (isAny(expr)) return expr.any.every(isTextOnly);
  return isNot(expr) ? isTextOnly(expr.not) : isText(expr);
}
