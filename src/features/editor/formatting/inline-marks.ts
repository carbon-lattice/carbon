/*
 * Marks inside a line: bold, italic, strikethrough, code, small text below
 * and above it, put on or taken off the selection or the word at the
 * cursor, and all of them cleared.
 */
import { syntaxTree } from "@codemirror/language";
import {
  EditorSelection,
  type ChangeSpec,
  type EditorState,
  type SelectionRange,
} from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import {
  FormatCommand,
  formatPlaceholder,
  parts,
  selectedLines,
  wordAt,
} from "./formatting";

/** An inline mark: what it is written with, and the node the parser makes. */
interface InlineMark {
  mark: string;
  node: string;
  /** For marks the parser shares between kinds, the length of the one. */
  length?: number;
}

const BOLD: InlineMark = { mark: "**", node: "StrongEmphasis" };

const ITALIC: InlineMark = { mark: "*", node: "Emphasis" };

const STRIKE: InlineMark = { mark: "~~", node: "Strikethrough" };

const HIGHLIGHT: InlineMark = { mark: "==", node: "Highlight" };

const CODE: InlineMark = { mark: "`", node: "InlineCode" };

/**
 * Bold, italic, strikethrough, highlight or inline code on each selection: around
 * the selected text; at a cursor inside a word, around the word; on an
 * empty line, around a word to type over (`formatPlaceholder`); else a
 * pair of marks with the cursor between them. In text that has the mark
 * already, the mark is taken off instead.
 */
function toggleInline(kind: InlineMark): FormatCommand {
  return (state) => {
    if (state.readOnly) return null;
    return {
      ...state.changeByRange((range) => {
        const around = enclosing(state, range, kind.node);
        if (around !== null) return unwrap(state, range, around);
        const { mark } = kind;
        if (range.empty) {
          const line = state.doc.lineAt(range.from);
          const word = wordAt(line, range.from);
          if (word !== null) {
            // In a word: the word, the cursor where it was in it.
            return {
              changes: [
                { from: word.from, insert: mark },
                { from: word.to, insert: mark },
              ],
              range: EditorSelection.cursor(range.from + mark.length),
            };
          }
          const { indent, quote, list } = parts(line);
          const rest = line.text.slice(
            indent.length + quote.length + list.length,
          );
          if (rest.trim() === "") {
            // Alone on a line, a pair of marks would read as a code fence
            // ("~~~~") or a rule ("****"): a word to type over goes in it.
            const placeholder = state.facet(formatPlaceholder);
            return {
              changes: { from: range.from, insert: mark + placeholder + mark },
              range: EditorSelection.range(
                range.from + mark.length,
                range.from + mark.length + placeholder.length,
              ),
            };
          }
          return {
            changes: { from: range.from, insert: mark + mark },
            range: EditorSelection.cursor(range.from + mark.length),
          };
        }
        return {
          changes: [
            { from: range.from, insert: mark },
            { from: range.to, insert: mark },
          ],
          range: EditorSelection.range(
            range.from + mark.length,
            range.to + mark.length,
          ),
        };
      }),
      scrollIntoView: true,
      userEvent: "input.format",
    };
  };
}

/** The node named `name` the whole of `range` is in, or `null`. */
export function enclosing(
  state: EditorState,
  range: SelectionRange,
  name: string,
): SyntaxNode | null {
  for (
    let node: SyntaxNode | null = syntaxTree(state).resolveInner(range.from, 1);
    node !== null;
    node = node.parent
  ) {
    if (node.name === name && node.from <= range.from && node.to >= range.to) {
      return node;
    }
  }
  // The cursor just after the closing mark, as after typing it.
  for (
    let node: SyntaxNode | null = syntaxTree(state).resolveInner(
      range.from,
      -1,
    );
    node !== null;
    node = node.parent
  ) {
    if (node.name === name && node.from <= range.from && node.to >= range.to) {
      return node;
    }
  }
  return null;
}

/** Takes the marks off `node`, keeping the selection on the same text. */
function unwrap(state: EditorState, range: SelectionRange, node: SyntaxNode) {
  const first = node.firstChild;
  const last = node.lastChild;
  const open = first !== null && /Mark$/.test(first.name) ? first : null;
  const close =
    last !== null && last !== first && /Mark$/.test(last.name) ? last : null;
  const changes: ChangeSpec[] = [];
  if (open !== null) changes.push({ from: open.from, to: open.to });
  if (close !== null) changes.push({ from: close.from, to: close.to });
  const set = state.changes(changes);
  return {
    changes: set,
    range: EditorSelection.range(
      set.mapPos(range.anchor, -1),
      set.mapPos(range.head, -1),
    ),
  };
}

export const toggleBold = toggleInline(BOLD);

export const toggleItalic = toggleInline(ITALIC);

export const toggleStrikethrough = toggleInline(STRIKE);

export const toggleHighlight = toggleInline(HIGHLIGHT);

export const toggleInlineCode = toggleInline(CODE);

/** An HTML tag around text, for what Markdown has no mark of its own. */
interface HtmlTag {
  open: string;
  close: string;
}

/**
 * Small text below the line, as in H<sub>2</sub>O, or above it, as in
 * x<sup>2</sup>: Markdown has no mark for them, HTML does, and GitHub and
 * Obsidian show it so too. Live preview hides the tags.
 */
export const toggleSubscript = toggleTag({ open: "<sub>", close: "</sub>" });

export const toggleSuperscript = toggleTag({ open: "<sup>", close: "</sup>" });

/**
 * A pair of tags on each selection, as `toggleInline` puts a mark: around
 * the selected text, the word at the cursor, or empty with the cursor in
 * it. In text inside the tags on its line, or with the tags selected too,
 * the tags come off instead.
 */
function toggleTag({ open, close }: HtmlTag): FormatCommand {
  return (state) => {
    if (state.readOnly) return null;
    return {
      ...state.changeByRange((range) => {
        const line = state.doc.lineAt(range.from);
        const unwrapAt = (openAt: number, closeAt: number) => {
          const changes = state.changes([
            { from: openAt, to: openAt + open.length },
            { from: closeAt, to: closeAt + close.length },
          ]);
          return {
            changes,
            range: EditorSelection.range(
              changes.mapPos(range.anchor, -1),
              changes.mapPos(range.head, -1),
            ),
          };
        };
        // Inside the tags on its line.
        const before = state.sliceDoc(line.from, range.from);
        const openAt = before.lastIndexOf(open);
        if (
          openAt !== -1 &&
          !before.slice(openAt).includes(close) &&
          range.to <= line.to
        ) {
          const after = state.sliceDoc(range.to, line.to);
          const closeAt = after.indexOf(close);
          if (closeAt !== -1 && !after.slice(0, closeAt).includes(open)) {
            return unwrapAt(line.from + openAt, range.to + closeAt);
          }
        }
        // The tags selected with their text.
        const text = state.sliceDoc(range.from, range.to);
        if (
          text.length >= open.length + close.length &&
          text.startsWith(open) &&
          text.endsWith(close)
        ) {
          return unwrapAt(range.from, range.to - close.length);
        }
        let { from, to } = range;
        if (range.empty) {
          const word = wordAt(line, range.from);
          if (word !== null) ({ from, to } = word);
        }
        return {
          changes: [
            { from, insert: open },
            { from: to, insert: close },
          ],
          range: range.empty
            ? EditorSelection.cursor(range.from + open.length)
            : EditorSelection.range(
                range.from + open.length,
                range.to + open.length,
              ),
        };
      }),
      scrollIntoView: true,
      userEvent: "input.format",
    };
  };
}

/** The inline marks "Clear formatting" takes off. */
const CLEARED = new Set([
  "StrongEmphasis",
  "Emphasis",
  "Strikethrough",
  "Highlight",
  "InlineCode",
]);

/**
 * Takes the formatting off: bold, italic, strikethrough and inline code
 * in the selection (at the cursor, the ones around it), and headings,
 * list marks and quotes on its lines, keeping their indent. Links and code
 * blocks stay: they are content, not looks.
 */
export const clearFormatting: FormatCommand = (state) => {
  if (state.readOnly) return null;
  const changes: ChangeSpec[] = [];
  const seen = new Set<number>();
  const remove = (from: number, to: number) => {
    if (from >= to || seen.has(from)) return;
    seen.add(from);
    changes.push({ from, to });
  };
  const clear = (node: SyntaxNode) => {
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (/Mark$/.test(child.name)) remove(child.from, child.to);
    }
  };
  const tree = syntaxTree(state);
  for (const range of state.selection.ranges) {
    if (range.empty) {
      for (const side of [1, -1] as const) {
        for (
          let node: SyntaxNode | null = tree.resolveInner(range.from, side);
          node !== null;
          node = node.parent
        ) {
          if (CLEARED.has(node.name)) clear(node);
        }
      }
    } else {
      tree.iterate({
        from: range.from,
        to: range.to,
        enter: ({ name, node }) => {
          if (CLEARED.has(name)) clear(node);
        },
      });
    }
  }
  for (const line of selectedLines(state)) {
    const { indent, quote, list, heading } = parts(line);
    const from = line.from + indent.length;
    remove(from, from + quote.length + list.length + heading.length);
  }
  if (changes.length === 0) return null;
  const set = state.changes(changes);
  return {
    changes: set,
    selection: state.selection.map(set, 1),
    scrollIntoView: true,
    userEvent: "input.format",
  };
};
