import type { NotePath } from "@carbon/core";

/*
 * The React key of the editor of each note. It is the path, but for a note
 * renamed in its editor: that one keeps the key it had, so the same editor
 * stays on the screen under the new path, with its cursor, scroll, undo
 * and drawn images, and nothing blinks.
 */
const keys = new Map<NotePath, string>();
let made = 0;

/** The key to mount the editor of the note at `path` with. */
export function noteKey(path: NotePath): string {
  return keys.get(path) ?? path;
}

/** The note at `from` is at `to` from now on: its editor goes on there. */
export function keepNoteKey(from: NotePath, to: NotePath): void {
  const key = noteKey(from);
  // Another note may come to the old path: an editor of its own for it.
  keys.set(from, `${from}\n${++made}`);
  keys.set(to, key);
}
