/* Links and footnotes put in at the selection. */
import { syntaxTree } from "@codemirror/language";
import {
  EditorSelection,
  type ChangeSpec,
  type EditorState,
} from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { FormatCommand } from "./formatting";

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
