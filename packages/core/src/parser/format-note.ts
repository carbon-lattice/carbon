import { findFrontmatter } from "./frontmatter";
import type { TextChange } from "./frontmatter-edit";
import { formatTable } from "./format-table";
import { listIndents } from "./format-lists";
import { markdownParser } from "./parse-note";

/**
 * Blocks whose blank lines are their content, left as they are: code,
 * fenced or indented, block comments and HTML.
 */
const KEPT_BLOCK =
  /^(FencedCode|CodeBlock|NoteCommentBlock|HTMLBlock|CommentBlock)$/;

/** What a comment in a line may touch before it: no space is put there. */
const OPENING = /[\s([{«“„"']/;
/** What a comment in a line may touch after it: no space is put there. */
const CLOSING = /[\s.,;:!?)\]}»”"'…]/;

/** Blocks that may stand one under another, without a blank line. */
const STACKED = new Set(["LinkReference", "FootnoteDefinition"]);

/** A block id alone on its line, as under a table: `^id`. */
const BLOCK_ID_LINE = /^[ \t]*\^[A-Za-z0-9-]+[ \t]*$/;

/**
 * Blocks that start below an image the text goes round, never beside it:
 * as the editor draws them.
 */
const CLEARING =
  /^(ATXHeading[1-6]|SetextHeading[12]|Table|FencedCode|CodeBlock|Blockquote|HorizontalRule)$/;

/** The alt text of an image: what stands between "![" and "]". */
const IMAGE_ALT = /^!\[([^\]]*)\]/;

/**
 * Whether the alt text of an image puts it on one side, the text going
 * round it: "Cat|right|300".
 */
function floatsAlt(alt: string): boolean {
  return alt
    .split("|")
    .slice(1)
    .some((part) => /^(left|right)$/i.test(part.trim()));
}

/** A line of only spaces and tabs, or of nothing. */
const BLANK = /^[ \t]*$/;

/**
 * The rules of `formatNote`, each of which can be left out:
 *
 * - `start`: no blank lines at the start, one under the frontmatter.
 * - `blocks`: one blank line between two blocks, and around an image
 *   alone on its line.
 * - `inside`: at most one blank line inside a block, as between the
 *   items of a list, and between link references or footnotes.
 * - `lists`: a nested list one indent further in than its item.
 * - `end`: one line break at the end.
 * - `tables`: tables laid out, their pipes in line.
 * - `comments`: a space each side of a comment in a line.
 */
export interface FormatRules {
  start: boolean;
  blocks: boolean;
  inside: boolean;
  lists: boolean;
  end: boolean;
  tables: boolean;
  comments: boolean;
}

/** Every rule on. */
export const DEFAULT_FORMAT_RULES: FormatRules = {
  start: true,
  blocks: true,
  inside: true,
  lists: true,
  end: true,
  tables: true,
  comments: true,
};

/**
 * The changes that tidy up the layout of a note, smallest first to last,
 * none if it is tidy already:
 *
 * - No blank lines at its start; one between the frontmatter and the
 *   text below it, which the editor does not show (the block of
 *   properties stands apart on its own).
 * - One blank line between any two blocks of the note: paragraphs,
 *   headings, lists, tables, quotes (callouts too), code blocks, block
 *   comments. Where there are more they become one; where there is none,
 *   one is put in. Link reference definitions may stand one under another,
 *   and footnote definitions too.
 *   The same around an image alone on its line, one the text goes round
 *   (`![Cat|right](cat.png)`) too: the editor puts the paragraphs below
 *   it beside it all the same.
 * - Below an image the text goes round, two blank lines between blocks
 *   stay two: they mark where the text goes on below the image, not
 *   beside it, as the editor draws it. Only the first such pair, and only
 *   before a block that starts below images anyway (`CLEARING`): there
 *   the image is cleared already.
 * - Inside a block, as between the items of a list, more blank lines
 *   become one, and none is put in: a list stays tight or loose. In code,
 *   block comments and HTML, blank lines are left as they are.
 * - A nested list stands one indent further in than the item it is in,
 *   the indent being `indent`, as Tab puts it in: a tab, or so many
 *   spaces; a list of the note itself at the left edge (`listIndents`).
 *   The rest of an item moves with its marker.
 * - It ends in one line break: blank lines at the end go, and a note
 *   without a line break at its end gets one. An empty note stays empty.
 * - Every table is laid out as Prettier lays it out (`formatTable`): its
 *   pipes in line, each column as wide as its widest cell.
 * - A comment in a line, `%%…%%`, has a space before and after it, not
 *   against the text: none at the edge of a line, after an opening
 *   bracket or quote, or before a closing one or a sign such as "." or
 *   ",". In a table, it is left as it is.
 *
 * Only the blocks and images of the note itself get a blank line put in,
 * not those in a list or a quote: a blank line there would change the
 * list or need the quote mark, and the rows of a table there start with
 * its marks. Blocks are found as the grammar of the editor finds them
 * (ADR-012). Changes go by whole lines, but for the spaces
 * around a comment, so a cursor or a selection away from them keeps its
 * place. Line breaks are kept as the
 * note writes them, `\r\n` too.
 *
 * `rules` leaves out the ones that are off (`FormatRules`): what they
 * would change stays as it is written.
 */
export function formatNote(
  text: string,
  rules: Partial<FormatRules> = {},
  indent = "    ",
): TextChange[] {
  const on: FormatRules = { ...DEFAULT_FORMAT_RULES, ...rules };
  const frontmatter = findFrontmatter(text);
  const start = frontmatter === null ? 0 : frontmatter.block.length;
  const body = text.slice(start);
  const lineBreak = body.includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(body);
  if (lines.every((line) => BLANK.test(line.text))) {
    // Nothing but blank lines below the frontmatter, or in the note: they
    // go, and the frontmatter ends in its own line break. Blank lines at
    // the start and at the end both: as they are with neither rule.
    if (!on.start && !on.end) return [];
    return body === "" ? [] : [{ from: start, to: text.length, insert: "" }];
  }

  // The lines of an image alone on its line, with a blank line around it.
  const imageLines = new Set<number>();
  // Those of them the text goes round.
  const floatLines = new Set<number>();
  // For each line, the block of the note it is in, by its place among
  // them, and what kind of block that is; blank lines between blocks have
  // none.
  const blockOf: (number | undefined)[] = [];
  const kinds: string[] = [];
  // For each line in code, a block comment or HTML, that block's start.
  const keptOf: (number | undefined)[] = [];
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
    for (let line = first; line <= last; line++) blockOf[line] = kinds.length;
    kinds.push(node.name);
    if (node.name === "Paragraph") {
      // An image alone on a line of a paragraph.
      for (const image of node.getChildren("Image")) {
        const line = lineAt(plainLines, image.from);
        const written = plain.slice(image.from, image.to);
        if (plainLines[line].text.trim() !== written) continue;
        imageLines.add(line);
        if (floatsAlt(IMAGE_ALT.exec(written)?.[1] ?? "")) floatLines.add(line);
      }
    }
    if (node.name === "Table") {
      // A block id alone on the line under a table names the table
      // (`blockIds`); GFM reads it as one more row, but it is no row to
      // lay out.
      const id = BLOCK_ID_LINE.test(plainLines[last].text) && last > first;
      tables.push({ first, last: id ? last - 1 : last });
    }
  }
  tree.iterate({
    enter(node) {
      if (!KEPT_BLOCK.test(node.name)) return;
      const first = lineAt(plainLines, node.from);
      const last = lineAt(plainLines, Math.max(node.from, node.to - 1));
      for (let line = first; line <= last; line++) keptOf[line] = node.from;
      return false;
    },
  });

  const changes: TextChange[] = [];
  // A space each side of a comment in a line, where it is against text.
  // Found in the text parsed, put in the note at the same line and column.
  const at = (offset: number) => {
    const line = lineAt(plainLines, offset);
    return start + lines[line].from + (offset - plainLines[line].from);
  };
  tree.iterate({
    enter(node) {
      if (!on.comments) return false;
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
  // The indent of each line of a list that is not as it should be.
  if (on.lists) {
    for (const [line, wanted] of listIndents(tree, plainLines, indent)) {
      const from = start + lines[line].from;
      const written = /^[ \t]*/.exec(lines[line].text)![0];
      changes.push({ from, to: from + written.length, insert: wanted });
    }
  }
  // Each table, as a whole, if its layout changes. Only the text of its
  // lines: the breaks between them stay.
  for (const { first, last } of on.tables ? tables : []) {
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
  // Blank lines at the start go; below the frontmatter, one stays.
  const leading = frontmatter === null ? 0 : 1;
  if (on.start && first !== leading) {
    changes.push({
      from: start,
      to: start + lines[first].from,
      insert: lineBreak.repeat(leading),
    });
  }
  // Whether an image the text goes round is above, not cleared yet: by a
  // block that starts below it, or by two blank lines.
  let floating = false;
  // Between the first and the last line with text: each run of blank
  // lines, or the place where one is missing.
  for (let i = first; i < last; i++) {
    if (floatLines.has(i)) floating = true;
    let next = i + 1;
    while (BLANK.test(lines[next].text)) next++;
    const blanks = next - i - 1;
    const wanted = blankLinesBetween(i, next, blanks);
    if (wanted === blanks) {
      i = next - 1;
      continue;
    }
    const from = start + lines[i].end;
    const to = start + lines[next].from - lineBreakAt(lines, next).length;
    changes.push({ from, to, insert: lineBreak.repeat(wanted) });
    i = next - 1;
  }
  /**
   * How many blank lines go between the lines `above` and `below`, with
   * `blanks` there now.
   */
  function blankLinesBetween(
    above: number,
    below: number,
    blanks: number,
  ): number {
    // Inside code, a block comment or HTML: as they are.
    const kept = keptOf[above];
    if (kept !== undefined && kept === keptOf[below]) return blanks;
    // With its rule off, a run stays as it is.
    const between = on.blocks ? 1 : blanks;
    const inside = on.inside ? Math.min(blanks, 1) : blanks;
    const block = blockOf[above];
    const next = blockOf[below];
    if (floating && block !== next && next !== undefined) {
      if (CLEARING.test(kinds[next])) floating = false;
      else if (blanks >= 2 && on.blocks) {
        // Below the image from here: the two blank lines say so.
        floating = false;
        return 2;
      }
    }
    if (imageLines.has(above) || imageLines.has(below)) return between;
    // Inside a block, as between the items of a list: at most one.
    if (block === undefined || block === next) return inside;
    // Link reference definitions may stand one under another, and so
    // may footnote definitions.
    const kind = kinds[block];
    if (STACKED.has(kind) && kinds[next ?? -1] === kind) return inside;
    return between;
  }

  // The end: the last line with text, then one line break.
  const end = start + lines[last].end;
  const tail = text.slice(end);
  if (on.end && tail !== lineBreak) {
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
