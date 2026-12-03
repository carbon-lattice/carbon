import {
  Facet,
  type ChangeSpec,
  type EditorState,
  type Line,
  type TransactionSpec,
} from "@codemirror/state";

/**
 * Formatting of Markdown, as the buttons of the formatting bar do it.
 * Each command takes the state and gives the change to dispatch, or
 * `null` when there is nothing to do (in a note that cannot be edited).
 */
export type FormatCommand = (state: EditorState) => TransactionSpec | null;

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
export function wordAt(
  line: Line,
  pos: number,
): { from: number; to: number } | null {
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

/** The lines the selection is on, each once. */
export function selectedLines(state: EditorState): Line[] {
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
export function onLines(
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

export function parts(line: Line) {
  const match = LINE_START.exec(line.text)!;
  const [, indent = "", quote = "", list = "", heading = ""] = match;
  return { indent, quote, list, heading };
}
