import { EditorSelection } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { clamp } from "../../../lib/numbers";
import { codeBlockLines } from "./code-at";

/**
 * Ctrl (Cmd on a Mac) and the mouse in a code block select whole lines of
 * its code, from the line pressed to the line the pointer is on, never
 * past the fences: the lines "Copy N lines of code" takes. Without Ctrl
 * the mouse selects as anywhere else, a part of a line too.
 */
export const codeLineDrag = EditorView.mouseSelectionStyle.of((view, event) => {
  if (
    event.button !== 0 ||
    !(event.ctrlKey || event.metaKey) ||
    event.shiftKey ||
    event.altKey
  ) {
    return null;
  }
  const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
  if (pos === null) return null;
  let block = codeBlockLines(view.state, pos);
  const pressed = view.state.doc.lineAt(pos).number;
  // On a fence, or a line of a block in a list that is not its code.
  if (block === null || pressed < block.first || pressed > block.last) {
    return null;
  }
  let anchor = view.state.doc.line(pressed).from;
  return {
    get(current) {
      const { doc } = view.state;
      const at = view.posAtCoords(
        { x: current.clientX, y: current.clientY },
        false,
      );
      const from = doc.lineAt(anchor);
      const to = doc.line(
        clamp(doc.lineAt(at).number, block!.first, block!.last),
      );
      return to.number >= from.number
        ? EditorSelection.single(from.from, to.to)
        : EditorSelection.single(from.to, to.from);
    },
    update(update) {
      if (!update.docChanged) return false;
      anchor = update.changes.mapPos(anchor);
      block = codeBlockLines(update.state, anchor) ?? block;
      return false;
    },
  };
});
