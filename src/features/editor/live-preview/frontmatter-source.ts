/*
 * The frontmatter as YAML: highlighted in source mode and while the
 * cursor is in it, the cursor and deletes kept to their side of it.
 */
import {
  EditorSelection,
  EditorState,
  type Range,
  type Transaction,
  StateField,
} from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import { frontmatterEnd, textStart } from "./frontmatter-range";
import { highlightYamlLine, type YamlToken } from "./yaml-highlight";
import { frontmatterTheme } from "./frontmatter-theme";
import { hidden } from "./frontmatter-state";

/**
 * Source mode: the YAML in a quiet monospace font, as in live preview
 * while it is edited, and a line below it, so the properties stand apart
 * from the text as the block does. Never hidden: source mode shows the
 * file as it is.
 */
export const frontmatterSource = [
  StateField.define<DecorationSet>({
    create: (state) => sourceDecorations(state),
    update: (value, transaction) =>
      transaction.docChanged ? sourceDecorations(transaction.state) : value,
    provide: (field) => EditorView.decorations.from(field),
  }),
  // Its own, not only through live preview: a note opened in source mode
  // after a start had no styles for these lines.
  frontmatterTheme,
];

/**
 * The selection kept out of the block: the cursor at the very start of
 * the note, or anywhere in a hidden frontmatter, goes to the start of the
 * text, and a selection made from the text stops there. `null` if it is
 * already out, or if the note has no line below its frontmatter.
 */
export function keptOut(
  state: EditorState,
  selection: EditorSelection,
): EditorSelection | null {
  const end = frontmatterEnd(state);
  if (end === null || end >= state.doc.length) return null;
  const body = textStart(state, end);
  const hide = hidden(state);
  let moved = false;
  const ranges = selection.ranges.map((range) => {
    let next = range;
    if (range.empty) {
      // Shown, the cursor may be in the YAML being edited, not in the
      // blank line below it.
      if (
        hide
          ? range.head < body
          : range.head === 0 || (range.head > end && range.head < body)
      ) {
        next = EditorSelection.cursor(body);
      }
    } else if (range.anchor >= body && range.head < body) {
      next = EditorSelection.range(range.anchor, body);
    } else if (hide && range.to < body) {
      next = EditorSelection.cursor(body);
    } else if (hide && range.anchor < body) {
      next = EditorSelection.range(body, range.head);
    }
    if (next !== range) moved = true;
    return next;
  });
  return moved ? EditorSelection.create(ranges, selection.mainIndex) : null;
}

/**
 * Whether a typed or deleted change touches what lies between the
 * frontmatter and the text, its line break and the blank line below it:
 * Backspace at the start of the text, Delete at the end of the YAML, or a
 * selection over both typed over. It would join the text to the closing
 * "---" and break the block.
 */
export function crossesBlock(transaction: Transaction): boolean {
  if (!transaction.docChanged) return false;
  if (
    !transaction.isUserEvent("input") &&
    !transaction.isUserEvent("delete") &&
    !transaction.isUserEvent("move")
  ) {
    return false;
  }
  const { startState } = transaction;
  const end = frontmatterEnd(startState);
  if (end === null || end >= startState.doc.length) return false;
  const body = textStart(startState, end);
  let crosses = false;
  transaction.changes.iterChangedRanges((fromA, toA) => {
    // All of the frontmatter, from the start, may go.
    if (fromA > 0 && fromA < body && toA > end) crosses = true;
  });
  return crosses;
}

function sourceDecorations(state: EditorState): DecorationSet {
  const end = frontmatterEnd(state);
  return end === null
    ? Decoration.none
    : Decoration.set(yamlLines(state, end, false), true);
}

const sourceLine = Decoration.line({ class: "cm-frontmatter-source" });

const endLine = Decoration.line({
  class: "cm-frontmatter-source cm-frontmatter-end",
});

const afterLine = Decoration.line({ class: "cm-frontmatter-after" });

/** The blank line below the YAML being edited, not shown. */
const gapLine = Decoration.line({ class: "cm-frontmatter-gap" });

/** Takes a hidden frontmatter out of the note as shown. */
export const hiddenBlock = Decoration.replace({ block: true });

/** A mark for each kind of piece of YAML (`highlightYamlLine`). */
const yamlMarks = Object.fromEntries(
  (["fence", "key", "punct", "string", "atom", "link", "comment"] as const).map(
    (token) => [token, Decoration.mark({ class: `cm-yaml-${token}` })],
  ),
) as Record<YamlToken, Decoration>;

/**
 * The YAML lines as text: quiet, colored as code is, and a line below the
 * last.
 */
export function yamlLines(state: EditorState, end: number, live: boolean) {
  const closing = state.doc.lineAt(end).number;
  const ranges: Range<Decoration>[] = [];
  for (let n = 1; n <= closing; n++) {
    const line = state.doc.line(n);
    ranges.push((n === closing ? endLine : sourceLine).range(line.from));
    for (const span of highlightYamlLine(line.text)) {
      ranges.push(
        yamlMarks[span.token].range(line.from + span.from, line.from + span.to),
      );
    }
  }
  if (closing < state.doc.lines) {
    const next = state.doc.line(closing + 1);
    const body = textStart(state, end);
    if (body > next.to) {
      // A blank line below: live preview hides it, as with the block;
      // source mode shows it, and it is the space below the YAML.
      if (live) {
        ranges.push(gapLine.range(next.from));
        ranges.push(afterLine.range(body));
      }
    } else {
      ranges.push(afterLine.range(next.from));
    }
  }
  return ranges;
}
