import { StateEffect, StateField, type EditorState } from "@codemirror/state";
import { EditorView, RectangleMarker, type ViewUpdate } from "@codemirror/view";
import { contentLayer, contentLeft } from "./content-layer";

const setHolding = StateEffect.define<boolean>();

const holdingAttributes: Record<string, string> = {
  class: "cb-holding-selection",
};
const noAttributes: Record<string, string> = {};

/**
 * Whether the editor is shown as focused while the focus is away, as in
 * its context menu (`EditorContextMenu`): live preview keeps the Markdown
 * under the cursor (`keepsFocus`), and the selection stays in sight.
 */
const holdingField = StateField.define<boolean>({
  create: () => false,
  update(holding, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setHolding)) holding = effect.value;
    }
    return holding;
  },
  provide: (field) =>
    EditorView.editorAttributes.compute([field], (state) =>
      state.field(field) ? holdingAttributes : noAttributes,
    ),
});

export const heldSelection = [
  holdingField,
  EditorView.domEventHandlers({
    // The text has the focus back: it is focused, no longer held.
    focus(_event, view) {
      holdSelection(view, false);
      return false;
    },
    // The right button leaves the selection as it is, for the menu to
    // act on: WebKitGTK would move the cursor to the press.
    mousedown(event) {
      if (event.button !== 2) return false;
      event.preventDefault();
      return true;
    },
  }),
  // The selection of the page, which the editor shows (`editorTheme`),
  // is not drawn without the focus: this one takes its place meanwhile,
  // as tall as the lines, as that one. The page's is hidden, so the two
  // are not drawn over each other. Not the one of drawSelection, which
  // reaches over the padding of the note, to the edges of the column.
  contentLayer({
    class: "cm-heldSelectionLayer",
    update: (update) =>
      update.docChanged ||
      update.selectionSet ||
      update.viewportChanged ||
      holdingChanged(update),
    markers: heldMarkers,
  }),
  EditorView.theme({
    ".cm-heldSelection": { backgroundColor: "var(--cb-selection)" },
    "&.cb-holding-selection .cm-content ::selection, &.cb-holding-selection .cm-content .cm-line ::selection, &.cb-holding-selection .cm-content .cm-line::selection":
      { backgroundColor: "transparent !important" },
  }),
];

/** The selection held, all of its ranges, drawn no wider than the text. */
function heldMarkers(view: EditorView): readonly RectangleMarker[] {
  if (!holding(view.state)) return [];
  // Those of CodeMirror are placed from the edge of the editor.
  const left = contentLeft(view);
  const column = view.contentDOM.getBoundingClientRect();
  const style = getComputedStyle(view.contentDOM);
  const textLeft = left + parseFloat(style.paddingLeft) * view.scaleX;
  const textRight =
    left + column.width - parseFloat(style.paddingRight) * view.scaleX;
  return view.state.selection.ranges
    .filter((range) => !range.empty)
    .flatMap((range) => {
      // The "- [ ]" of a task starts in the margin (`rawTaskStart`): the
      // selection of its line goes from there.
      const oneLine = view.state.doc.lineAt(range.from).to >= range.to;
      const start = oneLine ? view.coordsAtPos(range.from, 1) : null;
      const from = start ? start.left - column.left + left : textLeft;
      return withinColumn(
        RectangleMarker.forRange(view, "cm-heldSelection", range),
        Math.min(textLeft, from),
        textRight,
        left,
      );
    });
}

/**
 * `markers` cut at `left` and `right`, those wholly outside left out, and
 * placed from `origin`.
 */
export function withinColumn(
  markers: readonly RectangleMarker[],
  left: number,
  right: number,
  origin = 0,
): readonly RectangleMarker[] {
  return markers.flatMap((marker) => {
    const from = Math.max(marker.left, left);
    const to = Math.min(marker.left + (marker.width ?? 0), right);
    return to <= from
      ? []
      : [
          new RectangleMarker(
            "cm-heldSelection",
            from - origin,
            marker.top,
            to - from,
            marker.height,
          ),
        ];
  });
}

function holding(state: EditorState): boolean {
  return state.field(holdingField, false) ?? false;
}

/** Whether the editor counts as focused: it is, or it is held so. */
export function keepsFocus(view: EditorView): boolean {
  return view.hasFocus || holding(view.state);
}

/** Whether `update` started or stopped holding the editor. */
export function holdingChanged(update: ViewUpdate): boolean {
  return holding(update.startState) !== holding(update.state);
}

/** Shows `view` as focused while the focus is away, or stops. */
export function holdSelection(view: EditorView, on: boolean): void {
  if (holding(view.state) === on) return;
  view.dispatch({ effects: setHolding.of(on) });
}
