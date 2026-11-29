import type { Input } from "@lezer/common";
import { tags } from "@lezer/highlight";
import type {
  BlockContext,
  InlineContext,
  Line,
  MarkdownConfig,
} from "@lezer/markdown";

/**
 * Comments in Lezer Markdown, as in Obsidian: text between `%%` and `%%`
 * is the writer's own, not part of the note. The editor and the indexer
 * both use it, as with wiki links (ADR-012).
 *
 * ```
 * NoteComment            "%%a remark%%", inside a line
 *   NoteCommentMark      "%%"
 *   NoteCommentMark      "%%"
 * NoteCommentBlock       "%%" on a line, lines, "%%": a block of its own
 *   NoteCommentMark
 *   NoteCommentMark
 * ```
 *
 * - Inside a line, or across the lines of one paragraph, `%%…%%` is an
 *   inline comment. Its text is not read as Markdown.
 * - A line that starts with `%%`, at the top level of the note, starts a
 *   block comment that ends with the line that ends with `%%`, blank lines
 *   and all between. Nothing but white space may follow that `%%`.
 * - A `%%` with none after it to close it is text: typing the first one
 *   does not turn the rest of the note into a comment.
 * - Inside code nothing is a comment, as code is read first.
 *
 * Nothing inside a comment is indexed: no links, tags, headings or text
 * for search (`parseNote`).
 */
export const noteComment: MarkdownConfig = {
  defineNodes: [
    { name: "NoteComment", style: { "NoteComment/...": tags.comment } },
    {
      name: "NoteCommentBlock",
      block: true,
      style: { "NoteCommentBlock/...": tags.comment },
    },
    { name: "NoteCommentMark" },
  ],
  parseInline: [{ name: "NoteComment", parse: parseInlineComment }],
  parseBlock: [
    {
      name: "NoteCommentBlock",
      parse: parseBlockComment,
      // It starts on the line right below a paragraph, as a heading does,
      // not as more of the paragraph.
      endLeaf: (cx, line) => blockCommentClose(cx, line) !== -1,
    },
  ],
};

const PERCENT = 37; // %
const MARK = "%%";

function parseInlineComment(
  cx: InlineContext,
  next: number,
  pos: number,
): number {
  if (next !== PERCENT || cx.char(pos + 1) !== PERCENT) return -1;
  const close = cx.slice(pos + 2, cx.end).indexOf(MARK);
  if (close === -1) return -1;
  const closeAt = pos + 2 + close;
  return cx.addElement(
    cx.elt("NoteComment", pos, closeAt + 2, [
      cx.elt("NoteCommentMark", pos, pos + 2),
      cx.elt("NoteCommentMark", closeAt, closeAt + 2),
    ]),
  );
}

/**
 * Where the closing mark of a block comment starting on `line` is, or -1
 * if no block comment starts there. Looks only: no line is taken.
 */
function blockCommentClose(cx: BlockContext, line: Line): number {
  // At the top level only, and not indented as code.
  if (cx.depth !== 1 || line.indent >= 4) return -1;
  if (!line.text.startsWith(MARK, line.pos)) return -1;
  const from = cx.lineStart + line.pos;
  const rest = line.text.slice(line.pos + 2);
  const sameLine = rest.indexOf(MARK);
  if (sameLine !== -1) {
    // "%% … %%" alone on its line is a block; with text after it, the
    // comment is inline, in a paragraph.
    return rest.slice(sameLine + 2).trim() === "" ? from + 2 + sameLine : -1;
  }
  // The closing mark, looked for in the text below: the lines are only
  // taken once it is there.
  const lineEnd = cx.lineStart + line.text.length;
  const input = (cx as unknown as { input: Input }).input;
  const below = input.read(lineEnd, input.length);
  const close = below.indexOf(MARK);
  if (close === -1) return -1;
  const closeLineEnd = below.indexOf("\n", close);
  const after = below.slice(
    close + 2,
    closeLineEnd === -1 ? undefined : closeLineEnd,
  );
  return after.trim() === "" ? lineEnd + close : -1;
}

function parseBlockComment(cx: BlockContext, line: Line): boolean {
  const closeAt = blockCommentClose(cx, line);
  if (closeAt === -1) return false;
  const from = cx.lineStart + line.pos;
  while (cx.lineStart + line.text.length < closeAt + 2) {
    if (!cx.nextLine()) break;
  }
  addBlock(cx, from, closeAt);
  cx.nextLine();
  return true;
}

function addBlock(cx: BlockContext, from: number, closeAt: number): void {
  cx.addElement(
    cx.elt("NoteCommentBlock", from, closeAt + 2, [
      cx.elt("NoteCommentMark", from, from + 2),
      cx.elt("NoteCommentMark", closeAt, closeAt + 2),
    ]),
  );
}
