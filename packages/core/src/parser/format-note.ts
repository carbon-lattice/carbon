import { findFrontmatter } from "./frontmatter";
import type { TextChange } from "./frontmatter-edit";
import { formatTable } from "./format-table";
import { markdownParser } from "./parse-note";

/**
 * The blocks with one blank line above and below: headings, tables,
 * quotes, callouts among them, code blocks, fenced or indented, and
 * block comments (`%%` on lines of their own).
 */
const SPACED_BLOCK =
  /^((ATX|Setext)Heading\d|Table|Blockquote|FencedCode|CodeBlock|NoteCommentBlock)$/;

/** What a comment in a line may touch before it: no space is put there. */
const OPENING = /[\s([{«“„"']/;
/** What a comment in a line may touch after it: no space is put there. */
const CLOSING = /[\s.,;:!?)\]}»”"'…]/;

/** A block id alone on its line, as under a table: `^id`. */
const BLOCK_ID_LINE = /^[ \t]*\^[A-Za-z0-9-]+[ \t]*$/;

/** A line of only spaces and tabs, or of nothing. */
const BLANK = /^[ \t]*$/;

/**
 * The changes that tidy up the layout of a note, smallest first to last,
 * none if it is tidy already:
 *
 * - No blank lines at its start, nor right below the frontmatter.
 * - One blank line above and below every heading, table, quote (a
 *   callout too), code block and block comment, none above one at the
 *   start; more blank lines there become one. The same around an image alone on its line,
 *   one the text goes round (`![Cat|right](cat.png)`) too: the editor
 *   puts the paragraphs below it beside it all the same.
 * - It ends in one line break: blank lines at the end go, and a note
 *   without a line break at its end gets one. An empty note stays empty.
 * - Every table is laid out as Prettier lays it out (`formatTable`): its
 *   pipes in line, each column as wide as its widest cell.
 * - A comment in a line, `%%…%%`, has a space before and after it, not
 *   against the text: none at the edge of a line, after an opening
 *   bracket or quote, or before a closing one or a sign such as "." or
 *   ",". In a table, it is left as it is.
 *
 * Only the blocks and images of the note itself count, not those in a
 * list or a quote: a blank line there would change the list or need the
 * quote mark, and the rows of a table there start with its marks. Code blocks are never touched, as the grammar of the editor
 * finds them (ADR-012). Changes go by whole lines, but for the spaces
 * around a comment, so a cursor or a selection away from them keeps its
 * place. Line breaks are kept as the
 * note writes them, `\r\n` too.
 */
export function formatNote(text: string): TextChange[] {
  const frontmatter = findFrontmatter(text);
  const start = frontmatter === null ? 0 : frontmatter.block.length;
  const body = text.slice(start);
  const lineBreak = body.includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(body);
  if (lines.every((line) => BLANK.test(line.text))) {
    // Nothing but blank lines below the frontmatter, or in the note: they
    // go, and the frontmatter ends in its own line break.
    return body === "" ? [] : [{ from: start, to: text.length, insert: "" }];
  }

  // The lines that start and end a block with a blank line around it, of
  // the note itself (`SPACED_BLOCK`), and of an image alone on its line.
  const blockStarts = new Set<number>();
  const blockEnds = new Set<number>();
  const tables: { first: number; last: number }[] = [];
  // Parsed with "\n" for "\r\n": a "\r" at its end keeps a line from
  // being the delimiter row of a table. Found by line, which the two
  // texts have alike.
  const plain = body.replace(/\r\n/g, "\n");
  const plainLines = plain === body ? lines : splitLines(plain);
  const tree = markdownParser.parse(plain);
  for (
    let node = tree.topNode.firstChild;
    node !== null;
    node = node.nextSibling
  ) {
    const first = lineAt(plainLines, node.from);
    const last = lineAt(plainLines, Math.max(node.from, node.to - 1));
    if (node.name === "Paragraph") {
      // An image alone on a line of a paragraph.
      for (const image of node.getChildren("Image")) {
        const line = lineAt(plainLines, image.from);
        const written = plain.slice(image.from, image.to);
        if (plainLines[line].text.trim() !== written) continue;
        blockStarts.add(line);
        blockEnds.add(line);
      }
      continue;
    }
    if (node.name === "Table") {
      // A block id alone on the line under a table names the table
      // (`blockIds`); GFM reads it as one more row, but it is no row to
      // lay out.
      const id = BLOCK_ID_LINE.test(plainLines[last].text) && last > first;
      tables.push({ first, last: id ? last - 1 : last });
    }
    if (!SPACED_BLOCK.test(node.name)) continue;
    blockStarts.add(first);
    blockEnds.add(last);
  }

  const changes: TextChange[] = [];
  // A space each side of a comment in a line, where it is against text.
  // Found in the text parsed, put in the note at the same line and column.
  const at = (offset: number) => {
    const line = lineAt(plainLines, offset);
    return start + lines[line].from + (offset - plainLines[line].from);
  };
  tree.iterate({
    enter(node) {
      if (node.name === "Table" || /Code/.test(node.name)) return false;
      if (node.name !== "NoteComment") return;
      const before = plain.charAt(node.from - 1);
      const after = plain.charAt(node.to);
      if (before !== "" && !OPENING.test(before)) {
        changes.push({ from: at(node.from), to: at(node.from), insert: " " });
      }
      if (after !== "" && !CLOSING.test(after)) {
        changes.push({ from: at(node.to), to: at(node.to), insert: " " });
      }
      return false;
    },
  });
  // Each table, as a whole, if its layout changes. Only the text of its
  // lines: the breaks between them stay.
  for (const { first, last } of tables) {
    const rows = lines.slice(first, last + 1);
    const laidOut = formatTable(rows.map((line) => line.text));
    if (laidOut === null) continue;
    if (laidOut.every((text, i) => text === rows[i].text)) continue;
    const insert = laidOut
      .map((text, i) => (i === 0 ? "" : rows[i].breakBefore) + text)
      .join("");
    changes.push({
      from: start + rows[0].from,
      to: start + rows[rows.length - 1].end,
      insert,
    });
  }
  const first = lines.findIndex((line) => !BLANK.test(line.text));
  let last = lines.length - 1;
  while (BLANK.test(lines[last].text)) last--;
  if (first > 0) {
    // Blank lines at the start go.
    changes.push({ from: start, to: start + lines[first].from, insert: "" });
  }
  // Between the first and the last line with text: each run of blank
  // lines, or the place where one is missing, next to a block of
  // `SPACED_BLOCK` or an image.
  for (let i = first; i < last; i++) {
    let next = i + 1;
    while (BLANK.test(lines[next].text)) next++;
    const blanks = next - i - 1;
    const wanted = blockEnds.has(i) || blockStarts.has(next) ? 1 : blanks;
    if (wanted === blanks) {
      i = next - 1;
      continue;
    }
    const from = start + lines[i].end;
    const to = start + lines[next].from - lineBreakAt(lines, next).length;
    changes.push({ from, to, insert: lineBreak.repeat(wanted) });
    i = next - 1;
  }
  // The end: the last line with text, then one line break.
  const end = start + lines[last].end;
  const tail = text.slice(end);
  if (tail !== lineBreak) {
    changes.push({ from: end, to: text.length, insert: lineBreak });
  }
  // In order: a table ends where the blank lines after it start.
  return changes.sort((a, b) => a.from - b.from || a.to - b.to);
}

/** Applies the changes of `formatNote`, which come in order. */
export function applyChanges(text: string, changes: TextChange[]): string {
  let result = "";
  let at = 0;
  for (const change of changes) {
    result += text.slice(at, change.from) + change.insert;
    at = change.to;
  }
  return result + text.slice(at);
}

interface Line {
  /** Where it starts in the text, and where it ends, before its break. */
  from: number;
  end: number;
  text: string;
  /** The line break before it: "" for the first line. */
  breakBefore: string;
}

function splitLines(text: string): Line[] {
  const lines: Line[] = [];
  const pattern = /\r?\n/g;
  let from = 0;
  let breakBefore = "";
  for (let match = pattern.exec(text); match !== null;) {
    lines.push({
      from,
      end: match.index,
      text: text.slice(from, match.index),
      breakBefore,
    });
    breakBefore = match[0];
    from = match.index + match[0].length;
    match = pattern.exec(text);
  }
  lines.push({ from, end: text.length, text: text.slice(from), breakBefore });
  return lines;
}

/** The line break before line `index`. */
function lineBreakAt(lines: Line[], index: number): string {
  return lines[index].breakBefore;
}

/** The index of the line that holds `offset`. */
function lineAt(lines: Line[], offset: number): number {
  let low = 0;
  let high = lines.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (lines[middle].from <= offset) low = middle;
    else high = middle - 1;
  }
  return low;
}
