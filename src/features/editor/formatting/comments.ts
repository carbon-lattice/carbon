/* Comments as Carbon writes them, "%%…%%", put on or taken off. */
import { syntaxTree } from "@codemirror/language";
import {
  EditorSelection,
  type ChangeSpec,
  type EditorState,
  type Line,
} from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { clamp } from "../../../lib/numbers";
import { FormatCommand } from "./formatting";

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
