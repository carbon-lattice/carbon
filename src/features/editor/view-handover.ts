import { historyField } from "@codemirror/commands";
import { foldState } from "@codemirror/language";
import { EditorState, type Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { scrollParentOf } from "./glide";

/**
 * Where the user was in the editor of a note that was just renamed: the
 * editor of the new path is a new one (`key={path}`), and starts from
 * here, so the cursor, the scroll and undo stay as they were.
 */
export interface HandedView {
  /** The state as `EditorState.toJSON`, its undo history and folds too. */
  state: unknown;
  /** The text it holds, to check it against the text on disk. */
  text: string;
  scrollTop: number;
  focused: boolean;
}

/** What goes along besides the text and the cursor. */
const FIELDS = { history: historyField, folds: foldState };

const handedViews = new Map<string, HandedView>();

/** What the editor shows now, to hand over. */
export function snapshotView(view: EditorView): HandedView {
  return {
    state: view.state.toJSON(FIELDS),
    text: view.state.doc.toString(),
    scrollTop: scrollParentOf(view.dom)?.scrollTop ?? 0,
    focused: view.hasFocus,
  };
}

/** Tells the editor that will open the note at `path` where to start. */
export function handOverView(path: string, view: HandedView): void {
  handedViews.set(path, view);
}

/**
 * The state handed over for `path`, built with `extensions`, if there is
 * one for the very same `text`. Kept a moment, as React mounts an editor
 * twice in development.
 */
export function takeHandedView(
  path: string | undefined,
  text: string,
  extensions: Extension,
): { state: EditorState; view: HandedView } | null {
  if (path === undefined) return null;
  const view = handedViews.get(path);
  if (view === undefined) return null;
  setTimeout(() => {
    if (handedViews.get(path) === view) handedViews.delete(path);
  });
  if (view.text !== text) return null;
  try {
    const state = EditorState.fromJSON(view.state, { extensions }, FIELDS);
    return { state, view };
  } catch {
    return null;
  }
}
