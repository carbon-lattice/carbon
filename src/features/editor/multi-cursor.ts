import { addCursorAbove, addCursorBelow } from "@codemirror/commands";
import {
  selectNextOccurrence,
  selectSelectionMatches,
} from "@codemirror/search";
import {
  EditorSelection,
  EditorState,
  type Range,
  type StateCommand,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  rectangularSelection,
} from "@codemirror/view";

/*
 * Several cursors at once, as in Obsidian: what is typed goes in at each.
 *
 * - Alt+click adds a cursor, or takes away the one it is on.
 * - Shift+Alt and the mouse select a rectangle: the same columns of
 *   several lines, a range on each.
 * - Ctrl+Alt+Up and Ctrl+Alt+Down add one on the line above or below.
 * - Ctrl+D selects the word, then its next occurrence too; Ctrl+Shift+L
 *   all of them.
 * - Escape leaves one cursor.
 *
 * The keys but Ctrl+Shift+L come from the keymaps of CodeMirror. Ctrl and
 * a click, which adds a cursor there, follows links here.
 */

/** Selects every occurrence of what is selected, or of the word there. */
export const selectAllOccurrences: StateCommand = ({ state, dispatch }) => {
  const { main } = state.selection;
  const word = main.empty ? state.wordAt(main.head) : main;
  if (word === null) return false;
  const selected = state.update({
    selection: EditorSelection.single(word.from, word.to),
  });
  // One occurrence alone: it is selected at least.
  if (
    !selectSelectionMatches({
      state: selected.state,
      dispatch: (all) =>
        dispatch(
          state.update({
            selection: all.newSelection,
            userEvent: "select.search.matches",
          }),
        ),
    })
  )
    dispatch(selected);
  return true;
};

const selected = Decoration.mark({ class: "cm-selected-too" });

/** The page draws only the main selection: these are drawn here. */
const otherSelections = EditorView.decorations.compute(
  ["selection"],
  ({ selection }) => {
    const ranges: Range<Decoration>[] = selection.ranges
      .filter((range) => range !== selection.main && !range.empty)
      .map(({ from, to }) => selected.range(from, to));
    return Decoration.set(ranges);
  },
);

export const multiCursor = [
  EditorState.allowMultipleSelections.of(true),
  EditorView.clickAddsSelectionRange.of(
    (event) =>
      event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey,
  ),
  rectangularSelection({
    eventFilter: (event) =>
      event.button === 0 && event.altKey && event.shiftKey,
  }),
  // Before the one of CodeMirror, which needs a selection.
  keymap.of([
    { key: "Mod-Shift-l", run: selectAllOccurrences, preventDefault: true },
  ]),
  otherSelections,
  EditorView.theme({
    // Without the focus the selection drawn by the editor takes over, all
    // of its ranges (`heldSelection`).
    "&.cm-focused .cm-selected-too": {
      backgroundColor: "var(--cb-selection)",
    },
  }),
];

/** The commands of the palette, by the id of their text. */
export const CURSOR_COMMANDS = [
  { id: "cursor.addAbove", keys: "Mod+Alt+Up", run: addCursorAbove },
  { id: "cursor.addBelow", keys: "Mod+Alt+Down", run: addCursorBelow },
  { id: "cursor.nextOccurrence", keys: "Mod+D", run: selectNextOccurrence },
  {
    id: "cursor.allOccurrences",
    keys: "Mod+Shift+L",
    run: selectAllOccurrences,
  },
] as const;
