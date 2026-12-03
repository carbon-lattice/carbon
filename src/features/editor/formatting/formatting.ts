import { syntaxTree } from "@codemirror/language";
import {
  EditorSelection,
  Facet,
  type ChangeSpec,
  type EditorState,
  type Line,
  type SelectionRange,
  type TransactionSpec,
} from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { clamp } from "../../../lib/numbers";

/**
 * Formatting of Markdown, as the buttons of the formatting bar do it.
 * Each command takes the state and gives the change to dispatch, or
 * `null` when there is nothing to do (in a note that cannot be edited).
 */
export type FormatCommand = (state: EditorState) => TransactionSpec | null;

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
const CODE: InlineMark = { mark: "`", node: "InlineCode" };

/**
 * Bold, italic, strikethrough or inline code on each selection: around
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

/**
 * The word typed over when a mark is put on an empty line, in the language
 * of the app. "text" until the editor gives one.
 */
export const formatPlaceholder = Facet.define<string, string>({
  combine: (values) => values[0] ?? "text",
});

/** Letters, digits and "_": what a word is made of. */
const WORD = /[\p{L}\p{N}_]/u;

/** The word the cursor at `pos` is inside, not at its edge; or `null`. */
function wordAt(line: Line, pos: number): { from: number; to: number } | null {
  const at = pos - line.from;
  const text = line.text;
  if (!WORD.test(text.charAt(at - 1)) || !WORD.test(text.charAt(at))) {
    return null;
  }
  let from = at;
  while (from > 0 && WORD.test(text.charAt(from - 1))) from--;
  let to = at;
  while (to < text.length && WORD.test(text.charAt(to))) to++;
  return { from: line.from + from, to: line.from + to };
}

/** The node named `name` the whole of `range` is in, or `null`. */
function enclosing(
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
export const toggleInlineCode = toggleInline(CODE);

/**
 * A link: the selected text in "[text](|)" with the cursor where the
 * address goes, or "[|]()" with the cursor where the text goes.
 */
export const insertLink: FormatCommand = (state) => {
  if (state.readOnly) return null;
  return {
    ...state.changeByRange((range) => {
      if (range.empty) {
        return {
          changes: { from: range.from, insert: "[]()" },
          range: EditorSelection.cursor(range.from + 1),
        };
      }
      return {
        changes: [
          { from: range.from, insert: "[" },
          { from: range.to, insert: "]()" },
        ],
        range: EditorSelection.cursor(range.to + 3),
      };
    }),
    scrollIntoView: true,
    userEvent: "input.format",
  };
};

/**
 * A link to a note: the selected text in "[[text]]" with the cursor after
 * it, or "[[|]]" with the cursor where the name of the note goes, for the
 * suggestions of the notes (`linkCompletion`) to fill in.
 */
export const insertWikiLink: FormatCommand = (state) => {
  if (state.readOnly) return null;
  return {
    ...state.changeByRange((range) => {
      if (range.empty) {
        return {
          changes: { from: range.from, insert: "[[]]" },
          range: EditorSelection.cursor(range.from + 2),
        };
      }
      return {
        changes: [
          { from: range.from, insert: "[[" },
          { from: range.to, insert: "]]" },
        ],
        range: EditorSelection.cursor(range.to + 4),
      };
    }),
    scrollIntoView: true,
    userEvent: "input.format",
  };
};

/**
 * A new footnote, as in Obsidian: a reference `[^n]` after the selection,
 * n one more than the greatest number a label of the note has, and its
 * definition `[^n]: ` at the end of the note, right under a definition
 * that ends it or after a blank line, with the cursor there to write it.
 */
export const insertFootnote: FormatCommand = (state) => {
  if (state.readOnly) return null;
  let greatest = 0;
  for (const match of state.doc.toString().matchAll(/\[\^(\d+)\]/g)) {
    greatest = Math.max(greatest, Number(match[1]));
  }
  const label = `[^${greatest + 1}]`;
  const at = state.selection.main.to;
  // The last line with text; the reference is that text if it goes below.
  let last = state.doc.lines;
  while (last > 1 && state.doc.line(last).text.trim() === "") last--;
  const line = state.doc.line(last);
  const end = line.text.trim() === "" || at > line.to ? at : line.to;
  const underDefinition =
    end === line.to && end > at && inFootnoteDefinition(state, line.to);
  const definition = `${underDefinition ? "\n" : "\n\n"}${label}: `;
  const changes: ChangeSpec[] =
    end === at
      ? [{ from: at, insert: label + definition }]
      : [
          { from: at, insert: label },
          { from: end, insert: definition },
        ];
  return {
    changes,
    selection: EditorSelection.cursor(end + label.length + definition.length),
    scrollIntoView: true,
    userEvent: "input.format",
  };
};

/** Whether `pos` is in a footnote definition, `[^label]: …`. */
function inFootnoteDefinition(state: EditorState, pos: number): boolean {
  for (
    let node: SyntaxNode | null = syntaxTree(state).resolveInner(pos, -1);
    node !== null;
    node = node.parent
  ) {
    if (node.name === "FootnoteDefinition") return true;
  }
  return false;
}

/** A comment, `%%…%%`, that holds all of `from`–`to`, if one does. */
function commentAround(
  state: EditorState,
  from: number,
  to: number,
): SyntaxNode | null {
  let found: SyntaxNode | null = null;
  syntaxTree(state).iterate({
    from,
    to,
    enter(node) {
      if (found !== null) return false;
      if (node.name !== "NoteComment" && node.name !== "NoteCommentBlock") {
        return;
      }
      if (node.from <= from && node.to >= to) found = node.node;
      return false;
    },
  });
  return found;
}

/**
 * Comments out the selection, as Ctrl+/ does, or takes the comment off
 * the text it is in. The marks always hug the text, no spaces between:
 *
 * - At a cursor, the whole line goes in "%%line%%", its indent and the
 *   spaces at its end left out; on a blank line "%%|%%" is put in.
 * - Text on one line goes in "%%text%%", the spaces at its edges left out.
 * - Text over several lines goes in a block: "%%" alone on the line above
 *   the first line and below the last, right against them; blank lines at
 *   the edges of the selection stay outside.
 *
 * In a comment, its marks go, with the lines of a block's marks when they
 * hold nothing else.
 */
export const toggleComment: FormatCommand = (state) => {
  if (state.readOnly) return null;
  return {
    ...state.changeByRange((range) => {
      const comment = commentAround(state, range.from, range.to);
      if (comment !== null) {
        const changes: ChangeSpec[] = [];
        for (const mark of comment.getChildren("NoteCommentMark")) {
          let { from, to } = mark;
          const line = state.doc.lineAt(from);
          if (
            comment.name === "NoteCommentBlock" &&
            line.text.trim() === "%%"
          ) {
            // A line of its own: it goes with the line break beside it.
            if (from === comment.from && line.to < state.doc.length) {
              from = line.from;
              to = line.to + 1;
            } else if (line.from > 0) {
              from = line.from - 1;
              to = line.to;
            }
          }
          changes.push({ from, to });
        }
        const set = state.changes(changes);
        return { changes: set, range: range.map(set) };
      }
      const blank = (line: Line) => line.text.trim() === "";
      let first = state.doc.lineAt(range.from);
      let last = state.doc.lineAt(range.to);
      // A selection that ends at the start of a line leaves that line out.
      if (
        !range.empty &&
        range.to === last.from &&
        last.number > first.number
      ) {
        last = state.doc.line(last.number - 1);
      }
      if (first.number !== last.number) {
        while (first.number < last.number && blank(first)) {
          first = state.doc.line(first.number + 1);
        }
        while (last.number > first.number && blank(last)) {
          last = state.doc.line(last.number - 1);
        }
      }
      if (first.number !== last.number) {
        return {
          changes: [
            { from: first.from, insert: "%%\n" },
            { from: last.to, insert: "\n%%" },
          ],
          range: EditorSelection.range(first.from + 3, last.to + 3),
        };
      }
      // On one line: the selection, or at a cursor the whole line, without
      // the spaces at its edges.
      const [spanFrom, spanTo] = range.empty
        ? [first.from, first.to]
        : [range.from, range.to];
      const text = state.sliceDoc(spanFrom, spanTo);
      const from = spanFrom + (text.length - text.trimStart().length);
      const to = spanTo - (text.length - text.trimEnd().length);
      if (from >= to) {
        return {
          changes: { from: range.head, insert: "%%%%" },
          range: EditorSelection.cursor(range.head + 2),
        };
      }
      const changes = [
        { from, insert: "%%" },
        { from: to, insert: "%%" },
      ];
      if (range.empty) {
        const at = clamp(range.head, from, to) + 2;
        return { changes, range: EditorSelection.cursor(at) };
      }
      return { changes, range: EditorSelection.range(from + 2, to + 2) };
    }),
    scrollIntoView: true,
    userEvent: "input.format",
  };
};

/** The lines the selection is on, each once. */
function selectedLines(state: EditorState): Line[] {
  const lines: Line[] = [];
  let last = -1;
  for (const range of state.selection.ranges) {
    const first = state.doc.lineAt(range.from).number;
    // A selection that ends at the start of a line leaves that line out.
    const end = state.doc.lineAt(range.to);
    const lastLine =
      range.to === end.from && range.to > range.from
        ? end.number - 1
        : end.number;
    for (let n = Math.max(first, last + 1); n <= lastLine; n++) {
      lines.push(state.doc.line(n));
      last = n;
    }
  }
  return lines;
}

/** Changes on whole lines; the selection follows the text. */
function onLines(
  state: EditorState,
  change: (line: Line, index: number, lines: Line[]) => ChangeSpec | null,
): TransactionSpec | null {
  if (state.readOnly) return null;
  const lines = selectedLines(state);
  const changes = state.changes(
    lines
      .map((line, index) => change(line, index, lines))
      .filter((spec): spec is ChangeSpec => spec !== null),
  );
  return {
    changes,
    selection: state.selection.map(changes, 1),
    scrollIntoView: true,
    userEvent: "input.format",
  };
}

/** The indent of a line and what list or quote mark follows it. */
const LINE_START =
  /^(\s*)((?:>\s?)*)((?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)?(#{1,6}\s+)?/;

function parts(line: Line) {
  const match = LINE_START.exec(line.text)!;
  const [, indent = "", quote = "", list = "", heading = ""] = match;
  return { indent, quote, list, heading };
}

/**
 * The heading of each selected line set to `level`, 1 to 6, or taken off
 * with 0: the lines become plain text.
 */
export function setHeading(level: number): FormatCommand {
  const mark = level === 0 ? "" : `${"#".repeat(level)} `;
  return (state) =>
    onLines(state, (line) => {
      const { indent, quote, list, heading } = parts(line);
      if (heading === mark) return null;
      const from = line.from + indent.length + quote.length + list.length;
      return { from, to: from + heading.length, insert: mark };
    });
}

/** The level of the heading on the line of the cursor; 0 for none. */
export function headingLevel(state: EditorState): number {
  const line = state.doc.lineAt(state.selection.main.head);
  return parts(line).heading.trim().length;
}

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

type ListKind = "bullet" | "ordered" | "task";

const LIST_PATTERNS: Record<ListKind, RegExp> = {
  bullet: /^[-*+]\s+(?!\[[ xX]\]\s)/,
  ordered: /^\d+[.)]\s+/,
  task: /^[-*+]\s+\[[ xX]\]\s+/,
};

/**
 * A list on the selected lines: if every one is already that kind of
 * list, its marks come off; otherwise each line becomes an item of it,
 * in place of the mark of another kind. A numbered list counts from 1.
 * Blank lines among others are left as they are; on blank lines alone, as
 * an empty line with the cursor, the item is started.
 */
function toggleList(kind: ListKind): FormatCommand {
  return (state) => {
    const selected = selectedLines(state);
    const lines = selected.filter((line) => line.text.trim());
    // Only blank lines, as an empty line with the cursor: each gets the
    // mark, and the cursor goes after it, to type the item.
    const blank = lines.length === 0;
    const all =
      !blank &&
      lines.every((line) => LIST_PATTERNS[kind].test(parts(line).list));
    let number = 0;
    return onLines(state, (line) => {
      if (!blank && line.text.trim() === "") return null;
      const { indent, quote, list } = parts(line);
      const from = line.from + indent.length + quote.length;
      const mark =
        kind === "bullet" ? "- " : kind === "task" ? "- [ ] " : `${++number}. `;
      return { from, to: from + list.length, insert: all ? "" : mark };
    });
  };
}

export const toggleBulletList = toggleList("bullet");
export const toggleOrderedList = toggleList("ordered");
export const toggleTaskList = toggleList("task");

/**
 * A quote on the selected lines: "> " before each, or off if every one
 * has it already.
 */
export const toggleQuote: FormatCommand = (state) => {
  const lines = selectedLines(state);
  const all = lines.every((line) => parts(line).quote !== "");
  return onLines(state, (line) => {
    const { indent, quote } = parts(line);
    const from = line.from + indent.length;
    if (all) return { from, to: from + quote.length };
    return { from, insert: "> " };
  });
};

/**
 * A code block around the selected lines, or an empty one with the cursor
 * inside it. Inside a code block, its fences come off.
 */
export const toggleCodeBlock: FormatCommand = (state) => {
  if (state.readOnly) return null;
  const range = state.selection.main;
  const block = enclosing(state, range, "FencedCode");
  if (block !== null) {
    const open = state.doc.lineAt(block.from);
    const close = state.doc.lineAt(block.to);
    const closed =
      close.number > open.number && /^\s*(`{3,}|~{3,})\s*$/.test(close.text);
    const changes: ChangeSpec[] = [
      { from: open.from, to: Math.min(open.to + 1, state.doc.length) },
    ];
    if (closed) changes.push({ from: close.from - 1, to: close.to });
    const set = state.changes(changes);
    return {
      changes: set,
      selection: state.selection.map(set, -1),
      scrollIntoView: true,
      userEvent: "input.format",
    };
  }
  const first = state.doc.lineAt(range.from);
  const last = state.doc.lineAt(range.to);
  if (range.empty && first.text.trim() === "") {
    return {
      changes: { from: first.from, to: first.to, insert: "```\n\n```" },
      selection: { anchor: first.from + 4 },
      scrollIntoView: true,
      userEvent: "input.format",
    };
  }
  return {
    changes: [
      { from: first.from, insert: "```\n" },
      { from: last.to, insert: "\n```" },
    ],
    selection: EditorSelection.range(range.anchor + 4, range.head + 4),
    scrollIntoView: true,
    userEvent: "input.format",
  };
};

/** The inline marks "Clear formatting" takes off. */
const CLEARED = new Set([
  "StrongEmphasis",
  "Emphasis",
  "Strikethrough",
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
