import { Transaction } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { scrollParentOf } from "./glide";

/*
 * Changing the text of an editor in place: what came from disk or from
 * another editor of the note, and a change that keeps the line at the top
 * of the view where it was.
 */
/**
 * Shows `text` in place of what `view` holds, changing only the part that
 * differs. It is not an edit of this editor: not saved, and not undone,
 * since undo must not bring back a version that is no longer on disk or
 * that another editor of the note replaced.
 */
export function showText(view: EditorView, text: string): void {
  const change = difference(view.state.doc.toString(), text);
  if (change === null) return;
  view.dispatch({
    changes: change,
    annotations: [
      Transaction.remote.of(true),
      Transaction.addToHistory.of(false),
    ],
  });
}

/**
 * The one replacement that turns `from` into `to`, or `null` if they are
 * equal. Only the part that differs is replaced, so the cursor and the
 * scroll position stay where they are when the change is elsewhere.
 */
export function difference(
  from: string,
  to: string,
): { from: number; to: number; insert: string } | null {
  if (from === to) return null;
  const shortest = Math.min(from.length, to.length);
  let start = 0;
  while (start < shortest && from[start] === to[start]) start++;
  let end = 0;
  while (
    end < shortest - start &&
    from[from.length - 1 - end] === to[to.length - 1 - end]
  ) {
    end++;
  }
  return {
    from: start,
    to: from.length - end,
    insert: to.slice(start, to.length - end),
  };
}

/**
 * Whether the user can change the note. Not editable, the text takes no
 * focus, so live preview never shows the Markdown under a cursor.
 */
/**
 * Runs `change`, then scrolls so that the line at the top of the view is
 * where it was before, for a change that makes lines taller or shorter.
 * At once, not gliding, whatever the scroll is set to.
 */
export function keepingPlace(view: EditorView, change: () => void): void {
  const scroller = scrollParentOf(view.dom);
  if (scroller === null) {
    change();
    return;
  }
  const viewTop = scroller.getBoundingClientRect().top;
  // The line at the top of the view, and how far its top is from there.
  const at = view.lineBlockAtHeight(viewTop - view.documentTop).from;
  const offsetOf = () => view.documentTop + view.lineBlockAt(at).top - viewTop;
  const before = offsetOf();
  change();
  view.requestMeasure({
    read: offsetOf,
    write(after) {
      if (Math.abs(after - before) < 1) return;
      scroller.scrollTo({
        top: scroller.scrollTop + after - before,
        behavior: "instant",
      });
    },
  });
}
