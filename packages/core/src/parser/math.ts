import { tags } from "@lezer/highlight";
import type { Input } from "@lezer/common";
import type {
  BlockContext,
  Element,
  InlineContext,
  Line,
  MarkdownConfig,
} from "@lezer/markdown";

/**
 * Formulas in Lezer Markdown, as in Obsidian: TeX between `$` and `$` in
 * a line, or between `$$` and `$$` as a block of its own. The editor and
 * the indexer both use it (ADR-012), so nothing in a formula is read as
 * Markdown: `$a_1 * b_1$` has no emphasis, `$\#x$` no tag.
 *
 * ```
 * InlineMath       "$x^2$", or "$$x^2$$" with text beside it
 *   MathMark       "$"
 *   MathMark       "$"
 * MathBlock        "$$", lines, "$$"
 *   MathMark       "$$"
 *   MathMark       "$$"
 * ```
 *
 * - In a line, the opening `$` has no space after it, the closing one no
 *   space before it and no digit after it: "$5 and $10" are prices.
 *   `\$` is a dollar sign, in a formula and out of it.
 * - A block starts with `$$` at the start of a line, also in a list or a
 *   quote, and ends with the line that ends with the next `$$`. TeX takes
 *   no blank line in a formula, and neither does this: a `$$` with no
 *   other before the next blank line is text, so typing the first one
 *   does not turn the rest of the note into a formula.
 */
export const math: MarkdownConfig = {
  defineNodes: [
    { name: "InlineMath" },
    { name: "MathBlock", block: true },
    { name: "MathMark", style: tags.processingInstruction },
  ],
  parseInline: [{ name: "InlineMath", parse: parseInlineMath }],
  parseBlock: [
    {
      name: "MathBlock",
      parse: parseMathBlock,
      // Right below a paragraph too, not as more of it.
      endLeaf: (cx, line) => mathBlockClose(cx, line) !== -1,
    },
  ],
};

const DOLLAR = 36; // $
const BACKSLASH = 92; // \
const NEWLINE = 10;
const MARK = "$$";

function isSpace(char: number): boolean {
  return char === 32 || char === 9 || char === NEWLINE || char === -1;
}

function parseInlineMath(cx: InlineContext, next: number, pos: number): number {
  if (next !== DOLLAR) return -1;
  const size = cx.char(pos + 1) === DOLLAR ? 2 : 1;
  const from = pos + size;
  // "$$$" is no mark, and "$ x" is a sign on its own. Between "$$" there
  // may be spaces: nobody writes a price so.
  if (cx.char(from) === DOLLAR) return -1;
  if (size === 1 && isSpace(cx.char(from))) return -1;
  for (let at = from; at < cx.end; at++) {
    const char = cx.char(at);
    if (char === NEWLINE) return -1;
    if (char === BACKSLASH) {
      at++;
      continue;
    }
    if (char !== DOLLAR) continue;
    if (size === 2) {
      if (cx.char(at + 1) !== DOLLAR) continue;
      if (cx.slice(from, at).trim() === "") return -1;
    } else {
      const after = cx.char(at + 1);
      if (isSpace(cx.char(at - 1)) || (after >= 48 && after <= 57)) continue;
    }
    const to = at + size;
    return cx.addElement(
      cx.elt("InlineMath", pos, to, [
        cx.elt("MathMark", pos, from),
        cx.elt("MathMark", at, to),
      ]),
    );
  }
  return -1;
}

/**
 * Where the closing mark of a block starting on `line` is, or -1 if none
 * starts there. Looks only: no line is taken.
 */
function mathBlockClose(cx: BlockContext, line: Line): number {
  // Further in than its container by four is code.
  if (line.indent >= line.baseIndent + 4) return -1;
  if (!line.text.startsWith(MARK, line.pos)) return -1;
  const open = line.pos + 2;
  if (line.text.charAt(open) === "$") return -1;
  const same = line.text.indexOf(MARK, open);
  if (same !== -1) {
    // With text after it, the formula is in a line, in a paragraph.
    return line.text.slice(same + 2).trim() === "" &&
      line.text.slice(open, same).trim() !== ""
      ? cx.lineStart + same
      : -1;
  }
  // The lines below, only looked at until the mark is there.
  const input = (cx as unknown as { input: Input }).input;
  const quoted = line.text.slice(0, line.pos).includes(">");
  let start = cx.lineStart + line.text.length + 1;
  let empty = line.text.slice(open).trim() === "";
  while (start < input.length) {
    const text = lineFrom(input, start);
    if (quoted && !/^\s*>/.test(text)) return -1;
    const written = quoted ? text.replace(/^[\s>]+/, "") : text.trim();
    if (written === "") return -1;
    // Out of the list item it started in.
    if (!quoted && columnOf(text) < line.baseIndent) return -1;
    const close = text.indexOf(MARK);
    if (close !== -1) {
      empty &&= written.startsWith(MARK);
      return !empty && text.slice(close + 2).trim() === "" ? start + close : -1;
    }
    empty = false;
    start += text.length + 1;
  }
  return -1;
}

/** The text of the line that starts at `from`, read piece by piece. */
function lineFrom(input: Input, from: number): string {
  let text = "";
  while (from + text.length < input.length) {
    const at = from + text.length;
    const piece = input.read(at, Math.min(at + 256, input.length));
    const end = piece.indexOf("\n");
    if (end !== -1) return text + piece.slice(0, end);
    text += piece;
  }
  return text;
}

/** The column the text of a line starts at, a tab going to the next fourth. */
function columnOf(text: string): number {
  let column = 0;
  for (const char of text) {
    if (char === "\t") column += 4 - (column % 4);
    else if (char === " ") column++;
    else break;
  }
  return column;
}

function parseMathBlock(cx: BlockContext, line: Line): boolean {
  const closeAt = mathBlockClose(cx, line);
  if (closeAt === -1) return false;
  const from = cx.lineStart + line.pos;
  const parts: Element[] = [cx.elt("MathMark", from, from + 2)];
  while (cx.lineStart + line.text.length < closeAt + 2) {
    if (!cx.nextLine()) break;
    // The ">" of the quote it is in.
    parts.push(...line.markers);
  }
  parts.push(cx.elt("MathMark", closeAt, closeAt + 2));
  cx.addElement(cx.elt("MathBlock", from, closeAt + 2, parts));
  cx.nextLine();
  return true;
}
