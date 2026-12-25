import { spellings } from "./fold";

/**
 * A word as the FTS5 tokenizer `unicode61` sees one: letters, digits and
 * the marks on them. Everything else separates words.
 */
const WORD = /[\p{L}\p{N}\p{M}]+/gu;

/** The words of a text, as the search takes them. */
export function queryWords(text: string): string[] {
  return text.match(WORD) ?? [];
}

/** Conditions put together: all of them, any of them, or not one. */
export type Expr<Leaf> =
  { all: Expr<Leaf>[] } | { any: Expr<Leaf>[] } | { not: Expr<Leaf> } | Leaf;

/**
 * Words side by side and in order. `open`: the last one may be the start
 * of a word, as a word being typed is; an `"exact phrase"` is not, once
 * its closing quote is typed.
 */
export interface Text {
  words: string[];
  open: boolean;
}

export type TextExpr = Expr<Text>;

/** Which tasks: every one, those to do, or those done. */
export type TaskState = "any" | "todo" | "done";

/** What is looked for in the Markdown of a note, a part of it at a time. */
export type SourceCondition =
  /** A line with a match of the regular expression, from `/…/`. */
  | { regex: string }
  /** `line:`: a line that fits. */
  | { line: TextExpr }
  /** `section:`: a heading with the text up to the next one. */
  | { section: TextExpr }
  /** `task:`: a task that fits; `text` is `null` for any. */
  | { task: TaskState; text: TextExpr | null };

/** `[key]` or `[key:value]`; `value` as typed, `null` for none. */
export interface PropertyCondition {
  property: string;
  value: string | null;
}

/** One condition of a search. */
export type Condition =
  | Text
  /** `path:`: text the path of the note has. */
  | { path: string }
  /** `file:`: text the name of the note has. */
  | { file: string }
  /** `tag:`: the start of a tag of the note, without "#". */
  | { tag: string }
  | PropertyCondition
  | SourceCondition;

export type Query = Expr<Condition>;

/** What is said of an expression, whatever its leaves are. */
export function isAll<L>(expr: Expr<L>): expr is { all: Expr<L>[] } {
  return typeof expr === "object" && expr !== null && "all" in expr;
}
export function isAny<L>(expr: Expr<L>): expr is { any: Expr<L>[] } {
  return typeof expr === "object" && expr !== null && "any" in expr;
}
export function isNot<L>(expr: Expr<L>): expr is { not: Expr<L> } {
  return typeof expr === "object" && expr !== null && "not" in expr;
}

/** The leaves a match can come from: those that are not excluded. */
export function wantedLeaves<L>(expr: Expr<L>): L[] {
  if (isAll(expr)) return expr.all.flatMap(wantedLeaves);
  if (isAny(expr)) return expr.any.flatMap(wantedLeaves);
  return isNot(expr) ? [] : [expr as L];
}

const OPERATOR = /(path|file|tag|line|section|task-todo|task-done|task):/iuy;
const QUOTED = /"([^"]*)("?)/uy;
/** A slash inside is escaped, or in a class such as `[/]`. */
const REGEX = /\/((?:[^/\\[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+)\/(?=[\s)]|$)/uy;
/** Not closed yet, it needs the ":" to be told from text. */
const PROPERTY = /\[([^[\]:"]+)(?:\]|:([^\]]*)(?:\]|$))/uy;
/** In brackets, a closing one ends a word. */
const PLAIN = /[^\s()]+/uy;
const PLAIN_VALUE = /\S*/uy;
const PLAIN_VALUE_IN_GROUP = /[^\s)]*/uy;

/** Reads the text of a query from left to right. */
class Parser {
  private at = 0;
  private depth = 0;

  constructor(private readonly text: string) {}

  /**
   * Alternatives with `OR` between them, up to the end or, in a group, its
   * closing bracket. `leaf` makes a condition of what is written, or
   * `null` of what asks for nothing; `operators` reads the rest of the
   * syntax, where it has a meaning.
   */
  any<L>(leaf: LeafOf<L>, operators: (() => Read<L>) | null): Expr<L> | null {
    const alternatives: Expr<L>[] = [];
    let all: Expr<L>[] = [];
    const flush = () => {
      if (all.length > 0) alternatives.push(join("all", all));
      all = [];
    };
    for (;;) {
      this.take(/\s*/uy);
      if (this.at >= this.text.length) break;
      if (this.text[this.at] === ")") {
        this.at++;
        // One without its pair is nothing.
        if (this.depth > 0) break;
        continue;
      }
      if (this.take(/OR(?=[\s()]|$)/uy) !== null) {
        flush();
        continue;
      }
      const term = this.term(leaf, operators);
      if (term !== null) all.push(term);
    }
    flush();
    return alternatives.length === 0 ? null : join("any", alternatives);
  }

  private term<L>(
    leaf: LeafOf<L>,
    operators: (() => Read<L>) | null,
  ): Expr<L> | null {
    if (this.take(/-/uy) !== null) {
      // "- a" excludes nothing: the dash is on its own.
      if (/^(?:[\s)]|$)/u.test(this.text.slice(this.at, this.at + 1)))
        return null;
      const excluded = this.term(leaf, operators);
      return excluded === null ? null : { not: excluded };
    }
    if (this.text[this.at] === "(") {
      return this.group(() => this.any(leaf, operators));
    }
    const read = operators?.() ?? null;
    if (read !== null) return read.expr;
    const quoted = this.take(QUOTED);
    if (quoted !== null) return leaf(quoted[1], quoted[2] === "", true);
    return leaf(this.take(PLAIN)?.[0] ?? "", true, false);
  }

  private group<T>(read: () => T): T {
    this.at++;
    this.depth++;
    const inside = read();
    this.depth--;
    return inside;
  }

  /** An operator, a regular expression or a property, if one is here. */
  readonly condition = (): Read<Condition> => {
    const regex = this.take(REGEX);
    if (regex !== null) return { expr: { regex: regex[1] } };
    const property = this.take(PROPERTY);
    if (property !== null) {
      const key = property[1].trim();
      const value = property[2]?.trim() ?? "";
      return {
        expr:
          key === ""
            ? null
            : { property: key, value: value === "" ? null : value },
      };
    }
    const name = this.take(OPERATOR)?.[1].toLowerCase();
    switch (name) {
      case undefined:
        return null;
      case "path":
        return this.value((path) => ({ path }));
      case "file":
        return this.value((file) => ({ file }));
      case "tag":
        return this.value((tag) => {
          const start = tag.replace(/^#/, "");
          return start === "" ? null : { tag: start };
        });
    }
    // `task:""` asks for any task; the others, for text.
    const empty = this.take(/""/uy) !== null;
    const text = empty ? null : this.textValue();
    if (name === "line" || name === "section") {
      if (text === null) return { expr: null };
      return { expr: name === "line" ? { line: text } : { section: text } };
    }
    if (text === null && !empty) return { expr: null };
    const state =
      name === "task-todo" ? "todo" : name === "task-done" ? "done" : "any";
    return { expr: { task: state, text } };
  };

  /** The value of an operator that takes a name, or several in brackets. */
  private value(make: (value: string) => Condition | null): Read<Condition> {
    const leaf: LeafOf<Condition> = (text) => {
      const value = text.trim();
      return value === "" ? null : make(value);
    };
    if (this.text[this.at] === "(") {
      return { expr: this.group(() => this.any(leaf, null)) };
    }
    const quoted = this.take(QUOTED);
    const plain = this.depth > 0 ? PLAIN_VALUE_IN_GROUP : PLAIN_VALUE;
    const value = quoted?.[1] ?? this.take(plain)?.[0] ?? "";
    return { expr: leaf(value, true, false) };
  }

  /** The value of an operator that takes text: a word, a phrase, a group. */
  private textValue(): TextExpr | null {
    if (/^(?:[\s)]|$)/u.test(this.text.slice(this.at, this.at + 1)))
      return null;
    return this.term(textLeaf, null);
  }

  private take(pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.text);
    if (found !== null) this.at += found[0].length;
    return found;
  }
}

/** What an operator says, `expr` being `null` if it asks for nothing. */
type Read<L> = { expr: Expr<L> | null } | null;
type LeafOf<L> = (
  text: string,
  open: boolean,
  quoted: boolean,
) => Expr<L> | null;

function join<L>(how: "all" | "any", parts: Expr<L>[]): Expr<L> {
  if (parts.length === 1) return parts[0];
  return how === "all" ? { all: parts } : { any: parts };
}

/** Unquoted, the words of "well-known" may be apart; quoted, may not. */
function textLeaf(text: string, open: boolean, quoted: boolean) {
  const words = queryWords(text);
  if (words.length === 0) return null;
  if (quoted) return { words, open };
  return join<Text>(
    "all",
    words.map((word) => ({ words: [word], open: true })),
  );
}

/**
 * Reads what the user typed, as Obsidian does: words and `"exact
 * phrases"`, all of which a note must have; `a OR b`; `-a` for a note
 * without it; brackets to group; `/regular expressions/`; `path:`,
 * `file:`, `tag:`, `line:`, `section:`, `task:`, `task-todo:` and
 * `task-done:`, with a word, a phrase or a group after them; `[property]`
 * and `[property:value]`. An operator that is not known is plain words:
 * `title:x` is "title" and "x". `null` if it asks for nothing.
 */
export function parseQuery(text: string): Query | null {
  const parser = new Parser(text);
  return parser.any<Condition>(textLeaf, parser.condition);
}

/**
 * `expr` as an FTS5 query, or `null` if FTS5 has no way to say it: an
 * exclusion needs something to exclude from. Words are quoted: what the
 * user types is never read as FTS5 syntax.
 */
export function matchOf(expr: TextExpr): string | null {
  if (isAny(expr)) {
    const parts = expr.any.map(matchOf);
    return parts.includes(null) ? null : `(${parts.join(" OR ")})`;
  }
  if (isNot(expr)) return null;
  if (!isAll(expr)) {
    const terms = spellings(expr.words.join(" ")).map(
      (spelling) => `"${spelling}"${expr.open ? "*" : ""}`,
    );
    return terms.length === 1 ? terms[0] : `(${terms.join(" OR ")})`;
  }
  const wanted: string[] = [];
  const excluded: string[] = [];
  for (const part of expr.all) {
    const match = matchOf(isNot(part) ? part.not : part);
    if (match === null) return null;
    (isNot(part) ? excluded : wanted).push(match);
  }
  if (wanted.length === 0) return null;
  // Spelled out: FTS5 takes no implicit AND next to parentheses.
  const all = wanted.join(" AND ");
  if (excluded.length === 0) return expr.all.length > 1 ? `(${all})` : all;
  return `((${all}) NOT (${excluded.join(" OR ")}))`;
}

/**
 * What a note must have, at the least, for `expr` to be true of a part of
 * it: `expr` without what it excludes. `null` if that is nothing.
 */
export function neededText(expr: TextExpr): TextExpr | null {
  if (isNot(expr)) return null;
  if (isAll(expr)) {
    const parts = expr.all.map(neededText).filter((part) => part !== null);
    return parts.length === 0 ? null : join("all", parts);
  }
  if (isAny(expr)) {
    const parts = expr.any.map(neededText);
    return parts.includes(null) ? null : join("any", parts as TextExpr[]);
  }
  return expr;
}
