/*
 * The Markdown of a drawn image, shown above it while its button asks for
 * it, and where the cursor goes beside it.
 */
import { syntaxTree } from "@codemirror/language";
import type { SyntaxNode } from "@lezer/common";
import { StateEffect, StateField, type EditorState } from "@codemirror/state";
import { EditorView, type Rect } from "@codemirror/view";

export const revealImage = StateEffect.define<number>();

/**
 * Where the image starts whose Markdown the user asked to see: with its
 * button, or by coming to it with the arrow keys (`enterImage`). Only
 * that one shows its Markdown: a click beside an image puts the cursor on
 * the line above or below it. It is drawn again once the selection
 * leaves its line.
 */
export const revealedImage = StateField.define<number | null>({
  create: () => null,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(revealImage)) return effect.value;
    }
    if (value === null) return null;
    // Kept while the selection reaches into its line: one made from the
    // Markdown out to the lines around it, as Ctrl+Shift+Left at the
    // start of the line does, keeps the Markdown in sight.
    const at = tr.changes.mapPos(value);
    const line = tr.state.doc.lineAt(at);
    const touches = tr.state.selection.ranges.some(
      (range) => range.from <= line.to && range.to >= line.from,
    );
    return touches ? at : null;
  },
});

/**
 * Where the cursor is drawn beside an image: as high as a line of text,
 * at the bottom of the image, before or after it. The editor draws it as
 * high as the image otherwise.
 */
export function cursorBeside(dom: HTMLElement, pos: number): Rect {
  const rect = dom.getBoundingClientRect();
  const height = parseFloat(getComputedStyle(dom).lineHeight) || 24;
  const x = pos === 0 ? rect.left : rect.right;
  return {
    left: x,
    right: x,
    top: Math.max(rect.top, rect.bottom - height),
    bottom: rect.bottom,
  };
}

/** Shows the Markdown of the image drawn in `box`, to edit. */
export function revealSource(view: EditorView, box: HTMLElement): void {
  if (view.state.readOnly) return;
  const at = view.posAtDOM(box);
  // The cursor goes after the Markdown, at the end of the address, where
  // it is edited.
  let end = at;
  for (
    let node: SyntaxNode | null = syntaxTree(view.state).resolveInner(at, 1);
    node !== null;
    node = node.parent
  ) {
    if (node.name === "Image") {
      end = node.to;
      break;
    }
  }
  view.dispatch({ selection: { anchor: end }, effects: revealImage.of(at) });
  view.focus();
}

/** Whether the image at `from` shows its Markdown (`revealedImage`). */
export function revealed(state: EditorState, from: number): boolean {
  const at = state.field(revealedImage, false) ?? null;
  return (
    at !== null && state.doc.lineAt(at).from === state.doc.lineAt(from).from
  );
}
