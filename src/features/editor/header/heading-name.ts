import { Facet, Transaction } from "@codemirror/state";
import { ViewPlugin, type EditorView, type ViewUpdate } from "@codemirror/view";
import { firstHeading } from "../outline";

/** The longest name a heading gives a note, in characters. */
const MAX_NAME = 200;

/**
 * The name of a note made from the text of a heading (`Heading.text`,
 * its marks already gone): without the characters a file name cannot
 * have on Windows, nor those that break a wiki link to it ("#", "^",
 * "[", "]", "|"), its spaces one by one, no dots at its start (a hidden
 * file) or at its end. Empty when nothing of it is left.
 */
export function noteNameFromHeading(text: string): string {
  return text
    .replace(/[\\/:*?"<>|#^[\]]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, MAX_NAME)
    .trim()
    .replace(/^\.+/, "")
    .replace(/[. ]+$/, "")
    .trim();
}

/** Where an editor tells that the first heading of its note was edited. */
export interface HeadingNameHost {
  /** Whether the name follows the heading: asked before the work. */
  enabled(): boolean;
  /** The heading was edited and left: `name` is the one it gives the note. */
  sync(name: string): void;
}

/** The host of an editor; without one, the heading is not followed. */
export const headingNameHost = Facet.define<
  HeadingNameHost,
  HeadingNameHost | null
>({
  combine: (hosts) => hosts[0] ?? null,
});

/**
 * Tells the host when the first heading of the note was edited and is
 * done with: the cursor left it, the editor lost the focus, or the note
 * closed. Not while it is typed, as the rename puts the note under a new
 * path. A heading that only moved, or that came from disk, is not
 * an edit.
 */
export const headingNameSync = ViewPlugin.fromClass(
  class {
    /** The text of the first heading as last seen; `undefined`: not looked. */
    text: string | null | undefined;
    /** Edited and not told yet. */
    pending = false;

    constructor(readonly view: EditorView) {
      this.text = firstHeading(view.state)?.text ?? null;
    }

    update(update: ViewUpdate) {
      const host = update.state.facet(headingNameHost);
      if (host === null || !host.enabled()) {
        // Off: the heading is looked at again once it is on.
        this.pending = false;
        this.text = undefined;
        return;
      }
      if (this.text === undefined) {
        this.text = firstHeading(update.state)?.text ?? null;
      } else if (update.docChanged) {
        const text = firstHeading(update.state)?.text ?? null;
        // Text read from disk is not an edit.
        const edited = update.transactions.some(
          (tr) => tr.docChanged && !tr.annotation(Transaction.remote),
        );
        if (text !== this.text && edited) {
          this.pending = true;
        }
        this.text = text;
      }
      if (!this.pending) return;
      const left = update.focusChanged && !update.view.hasFocus;
      if (left || !this.onHeading(update)) this.tell();
    }

    destroy() {
      if (this.pending) this.tell();
    }

    /** Whether the cursor is in the first heading. */
    onHeading(update: ViewUpdate): boolean {
      const heading = firstHeading(update.state);
      if (heading === null) return false;
      const { head } = update.state.selection.main;
      return heading.from <= head && head <= heading.to;
    }

    tell() {
      this.pending = false;
      const name = noteNameFromHeading(this.text ?? "");
      const host = this.view.state.facet(headingNameHost);
      // After the update: the rename reads the editor and puts it away.
      if (name !== "" && host !== null) queueMicrotask(() => host.sync(name));
    }
  },
);
