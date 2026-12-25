import { VaultError } from "../errors";
import { withoutFrontmatter } from "../parser/parse-note";
import type { TextRange } from "../types";
import { fold, foldSimple } from "./fold";
import type { MarkedText } from "./marks";
import {
  isAll,
  isAny,
  isNot,
  type SourceCondition,
  type TextExpr,
} from "./query";

/** Letters, digits and marks: what words are made of. */
const WORD_CHAR = "[\\p{L}\\p{N}\\p{M}]";
const FENCE = /^(?:\s|>)*(`{3,}|~{3,})/u;
const HEADING = /^ {0,3}#{1,6}(?:\s|$)/u;
const TASK = /^(?:\s|>)*(?:[-*+]|\d{1,9}[.)])\s+\[(.)\]\s/u;

/** Where a text has something: its range, empty for a place alone. */
export type Finder = (text: string) => TextRange | null;

/**
 * Finds the first place in the Markdown of a note that a condition is
 * true of, without its frontmatter. Rejects a regular expression that is
 * not valid with a `VaultError`.
 */
export function sourceFinder(condition: SourceCondition): Finder {
  if ("regex" in condition) {
    const regex = compile(condition.regex);
    // A line at a time, so that a slow expression stays with short texts.
    return inParts(lines, (line) => {
      const found = regex.exec(line);
      return found === null
        ? null
        : { start: found.index, end: found.index + found[0].length };
    });
  }
  if ("line" in condition) return inParts(lines, textFinder(condition.line));
  if ("section" in condition) {
    return inParts(sections, textFinder(condition.section));
  }
  const { task, text } = condition;
  const find = text === null ? () => ({ start: 0, end: 0 }) : textFinder(text);
  return inParts(
    (body) =>
      lines(body).filter(({ code, start, end }) => {
        const mark = code ? null : TASK.exec(body.slice(start, end))?.[1];
        if (mark === null || mark === undefined) return false;
        return task === "any" || (task === "todo") === (mark === " ");
      }),
    find,
  );
}

function compile(pattern: string): RegExp {
  // `u` for letters of any script; it refuses some escapes that people
  // write, such as `\-`.
  for (const flags of ["iu", "i"]) {
    try {
      return new RegExp(pattern, flags);
    } catch {
      // The next one, or none.
    }
  }
  throw new VaultError(
    "badRegex",
    pattern,
    `Not a valid regular expression: ${pattern}`,
  );
}

function inParts(parts: (body: string) => TextRange[], find: Finder): Finder {
  return (text) => {
    const body = withoutFrontmatter(text);
    for (const part of parts(body)) {
      const found = find(body.slice(part.start, part.end));
      if (found !== null) {
        return {
          start: part.start + found.start,
          end: part.start + found.end,
        };
      }
    }
    return null;
  };
}

interface Line extends TextRange {
  /** In a block of code, or its fence. */
  code: boolean;
}

/** The lines of a note that are not blank. */
function lines(body: string): Line[] {
  const result: Line[] = [];
  let fence: string | null = null;
  let start = 0;
  while (start < body.length) {
    let next = body.indexOf("\n", start);
    if (next === -1) next = body.length;
    const line = body.slice(start, next);
    const mark = FENCE.exec(line)?.[1];
    const code = fence !== null || mark !== undefined;
    if (mark !== undefined) {
      if (fence === null) fence = mark;
      else if (mark.startsWith(fence)) fence = null;
    }
    if (line.trim() !== "") {
      const end = line.endsWith("\r") ? next - 1 : next;
      result.push({ start, end, code });
    }
    start = next + 1;
  }
  return result;
}

/** The text before the first heading, then each heading with its own. */
function sections(body: string): TextRange[] {
  const starts = lines(body)
    .filter(
      ({ code, start, end }) => !code && HEADING.test(body.slice(start, end)),
    )
    .map(({ start }) => start);
  if (starts[0] !== 0) starts.unshift(0);
  return starts.map((start, i) => ({
    start,
    end: starts[i + 1] ?? body.length,
  }));
}

/**
 * Finds where a text has what `expr` asks for, compared as the index
 * compares words (`fold`): the first place of the words of it, or the
 * start if it only excludes some.
 */
export function textFinder(expr: TextExpr): Finder {
  const find = foldedFinder(expr);
  return (text) => {
    const simple = foldSimple(text);
    if (simple !== null) return find(simple);
    const folded = fold(text);
    const found = find(folded.text);
    if (found === null) return null;
    const { offsets } = folded;
    return {
      start: offsets[found.start] ?? text.length,
      end: offsets[found.end] ?? text.length,
    };
  };
}

function foldedFinder(expr: TextExpr): Finder {
  if (isNot(expr)) {
    const find = foldedFinder(expr.not);
    return (text) => (find(text) === null ? { start: 0, end: 0 } : null);
  }
  if (isAll(expr)) {
    const finders = expr.all.map(foldedFinder);
    return (text) => {
      const found: TextRange[] = [];
      for (const find of finders) {
        const range = find(text);
        if (range === null) return null;
        found.push(range);
      }
      return first(found);
    };
  }
  if (isAny(expr)) {
    const finders = expr.any.map(foldedFinder);
    return (text) =>
      first(
        finders.map((find) => find(text)).filter((range) => range !== null),
      );
  }
  // The words are letters, digits and marks only: none needs escaping.
  // At the start of a word: nothing of a word just before.
  const words = expr.words.map((word) => fold(word).text);
  const pattern = new RegExp(
    `(?<!${WORD_CHAR})${words.join(`(?:(?!${WORD_CHAR})[^\\n])+`)}` +
      (expr.open ? "" : `(?!${WORD_CHAR})`),
    "u",
  );
  return (text) => {
    const found = pattern.exec(text);
    return found === null
      ? null
      : { start: found.index, end: found.index + found[0].length };
  };
}

/** The first of some places, one with text before an empty one. */
function first(ranges: TextRange[]): TextRange | null {
  const shown = ranges.filter(({ start, end }) => end > start);
  return (shown.length > 0 ? shown : ranges).reduce<TextRange | null>(
    (best, range) => (best === null || range.start < best.start ? range : best),
    null,
  );
}

/** Characters of the line shown before a match, and in all. */
const LEAD = 40;
const SNIPPET_LENGTH = 120;

/** The line that a match is on, cut short with "…" far from it. */
export function snippetAt(text: string, match: TextRange): MarkedText {
  const lineStart = text.lastIndexOf("\n", match.start - 1) + 1;
  const newLine = text.indexOf("\n", match.start);
  const lineEnd = newLine === -1 ? text.length : newLine;
  const line = text.slice(lineStart, lineEnd).trimEnd();
  const at = match.start - lineStart;

  const indent = line.length - line.trimStart().length;
  let from = Math.min(indent, at);
  if (at - from > LEAD) {
    // From the start of a word.
    const space = line.indexOf(" ", at - LEAD);
    from = space === -1 || space >= at ? at : space + 1;
  }
  const to = Math.min(line.length, from + SNIPPET_LENGTH);
  const lead = from > indent ? "…" : "";
  const shift = lead.length - from;
  const start = at + shift;
  const end = Math.min(match.end - lineStart, to) + shift;
  return {
    text: lead + line.slice(from, to) + (to < line.length ? "…" : ""),
    matches: end > start ? [{ start, end }] : [],
  };
}
