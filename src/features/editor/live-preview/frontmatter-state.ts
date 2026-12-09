/*
 * What the parts of the properties block share: the requests to open a
 * field and making an edit in the YAML.
 */
import { editFrontmatter, type PropertyEdit } from "@carbon-lattice/core";
import { StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { frontmatterEnd, textStart } from "./frontmatter-range";

/** A field of the block to open for typing once it is drawn anew. */
export type OpenRequest = { kind: "add" } | { kind: "value"; key: string };

export const openRequest = StateEffect.define<OpenRequest>();

/** The field for a first property, opened in a note without any, closed. */
export const stopAdding = StateEffect.define<null>();

/** Makes `edit` in the frontmatter of the note; then opens `next`. */
export function apply(
  view: EditorView,
  edit: PropertyEdit,
  next?: OpenRequest,
) {
  const { state } = view;
  const end = frontmatterEnd(state);
  const change = editFrontmatter(
    end === null ? "" : state.sliceDoc(0, end),
    edit,
  );
  if (change === null) return;
  let { to, insert } = change;
  if (end === null) {
    // A new frontmatter, and the blank line below it (`formatNote`).
    if (state.doc.length > 0) insert += "\n";
  } else if (change.from === 0 && to === end && insert === "") {
    // The last property gone, and the frontmatter with it: the line
    // break and the blank line below it too.
    to = textStart(state, end);
  }
  view.dispatch({
    changes: { from: change.from, to, insert },
    effects: next === undefined ? [] : openRequest.of(next),
    userEvent: "input",
  });
}

/** Puts the cursor in the YAML, on its first key or the empty line. */
export function openSource(view: EditorView) {
  const { doc } = view.state;
  view.dispatch({
    selection: { anchor: doc.line(Math.min(2, doc.lines)).from },
  });
  view.focus();
}
