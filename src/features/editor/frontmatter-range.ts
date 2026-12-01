import type { EditorState } from "@codemirror/state";

/** The longest a frontmatter is looked for; past that it is text. */
const LOOKUP = 65536;

/**
 * Where the frontmatter at the start of the note ends: the end of the
 * "---" or "..." line that closes it, after a "---" first line, as the
 * core finds it (`readFrontmatter`). `null` without one. Lines are
 * checked, not parsed: the Markdown grammar of the editor does not know
 * frontmatter.
 *
 * One with nothing in it but blank lines and comments is `null` too: a
 * note has properties only with at least one, so two "---" lines typed
 * at the top of a note are horizontal rules, not a block of properties.
 */
export function frontmatterEnd(state: EditorState): number | null {
  if (!/^---[ \t]*$/.test(state.doc.line(1).text)) return null;
  const limit = Math.min(state.doc.length, LOOKUP);
  let empty = true;
  for (let n = 2; n <= state.doc.lines; n++) {
    const line = state.doc.line(n);
    if (line.from > limit) return null;
    if (/^(---|\.\.\.)[ \t]*$/.test(line.text)) return empty ? null : line.to;
    if (!/^\s*(#.*)?$/.test(line.text)) empty = false;
  }
  return null;
}
