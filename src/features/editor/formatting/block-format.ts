/*
 * Blocks of lines: headings, lists, quotes and code blocks, made of the
 * lines of the selection or taken off them.
 */
import {
  EditorSelection,
  type ChangeSpec,
  type EditorState,
} from "@codemirror/state";
import { FormatCommand, onLines, parts, selectedLines } from "./formatting";
import { enclosing } from "./inline-marks";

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
