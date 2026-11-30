import type { Tree } from "@lezer/common";
import { tags } from "@lezer/highlight";
import type {
  BlockContext,
  DelimiterType,
  InlineContext,
  Line,
  MarkdownConfig,
} from "@lezer/markdown";

/**
 * Footnotes in Lezer Markdown, as in Obsidian. The editor and the indexer
 * both use it, as with wiki links (ADR-012).
 *
 * ```
 * FootnoteReference      "[^1]", in the text
 *   FootnoteMark         "[^"
 *   FootnoteLabel        "1"
 *   FootnoteMark         "]"
 * InlineFootnote         "^[a note *here*]": the note written in place
 *   FootnoteMark         "^["
 *   Emphasis …           its text, read as Markdown
 *   FootnoteMark         "]"
 * FootnoteDefinition     "[^1]: The note.", a block of its own
 *   FootnoteMark         "[^"
 *   FootnoteLabel        "1"
 *   FootnoteMark         "]:"
 *   Paragraph …          its text, read as blocks
 * ```
 *
 * - A label is anything but spaces and brackets: `[^1]`, `[^note-a]`.
 * - A definition starts a line at the top level of the note; the lines
 *   below it indented by four spaces or a tab are more of it, blank lines
 *   between them too, so it can hold paragraphs and lists. A line right
 *   below it that is not indented goes on its paragraph, as in a list
 *   item, unless it starts a definition of its own.
 * - Read before Markdown links: `[^1]` is no link, `[^1]: text` no link
 *   reference. `^[` is read before superscript.
 * - Which reference goes with which definition, and their numbers, are
 *   for `noteFootnotes`.
 */
export const footnote: MarkdownConfig = {
  defineNodes: [
    { name: "FootnoteReference", style: tags.link },
    { name: "InlineFootnote" },
    {
      name: "FootnoteDefinition",
      block: true,
      composite: continueDefinition,
    },
    { name: "FootnoteMark", style: tags.processingInstruction },
    { name: "FootnoteLabel", style: tags.labelName },
  ],
  parseInline: [
    { name: "FootnoteReference", parse: parseReference, before: "Link" },
    { name: "InlineFootnote", parse: parseInlineStart, before: "Superscript" },
    { name: "InlineFootnoteEnd", parse: parseInlineEnd, before: "LinkEnd" },
  ],
  parseBlock: [
    {
      name: "FootnoteDefinition",
      parse: parseDefinition,
      // A definition right below a paragraph, or below another one, starts
      // a block of its own: definitions stand one under another.
      endLeaf: (_cx, line) => endsLeaf(line),
    },
  ],
};

const OPEN = 91; // [
const CLOSE = 93; // ]
const CARET = 94; // ^

/** A label and what closes it, after "[^". */
const LABEL = /^([^\s[\]]+)\]/;
/** The same at the start of a definition. */
const DEFINITION = /^\[\^([^\s[\]]+)\]:/;

/** Indent of the lines that go on a definition. */
const DEFINITION_INDENT = 4;

const InlineFootnoteStart: DelimiterType = {};

function parseReference(cx: InlineContext, next: number, pos: number): number {
  if (next !== OPEN || cx.char(pos + 1) !== CARET) return -1;
  const label = LABEL.exec(cx.slice(pos + 2, cx.end))?.[1];
  if (label === undefined) return -1;
  const labelEnd = pos + 2 + label.length;
  return cx.addElement(
    cx.elt("FootnoteReference", pos, labelEnd + 1, [
      cx.elt("FootnoteMark", pos, pos + 2),
      cx.elt("FootnoteLabel", pos + 2, labelEnd),
      cx.elt("FootnoteMark", labelEnd, labelEnd + 1),
    ]),
  );
}

function parseInlineStart(
  cx: InlineContext,
  next: number,
  pos: number,
): number {
  if (next !== CARET || cx.char(pos + 1) !== OPEN) return -1;
  return cx.addDelimiter(InlineFootnoteStart, pos, pos + 2, true, false);
}

/**
 * The "]" that closes an inline footnote. One that closes a link inside
 * it, `^[see [this](x)]`, is the link's.
 */
function parseInlineEnd(cx: InlineContext, next: number, pos: number): number {
  if (next !== CLOSE || cx.hasOpenLink) return -1;
  const index = cx.findOpeningDelimiter(InlineFootnoteStart);
  if (index === null) return -1;
  const start = cx.getDelimiterAt(index);
  if (start === null) return -1;
  const content = cx.takeContent(index);
  return cx.addElement(
    cx.elt("InlineFootnote", start.from, pos + 1, [
      cx.elt("FootnoteMark", start.from, start.to),
      ...content,
      cx.elt("FootnoteMark", pos, pos + 1),
    ]),
  );
}

/**
 * The length of "[^label]:" if a definition starts on `line`, or -1.
 * Looks only: nothing is taken.
 */
function definitionMarkLength(cx: BlockContext, line: Line): number {
  if (cx.depth !== 1 || line.indent >= 4) return -1;
  const found = DEFINITION.exec(line.text.slice(line.pos));
  return found === null ? -1 : found[0].length;
}

/**
 * Whether a definition starts on `line` below a paragraph. Below one in a
 * list or a definition, the line is more of it only by being lazy: the
 * paragraph ends, and so does the list.
 */
function endsLeaf(line: Line): boolean {
  return (
    line.basePos === 0 &&
    line.indent < 4 &&
    DEFINITION.test(line.text.slice(line.pos))
  );
}

function parseDefinition(cx: BlockContext, line: Line): boolean | null {
  const length = definitionMarkLength(cx, line);
  if (length === -1) return false;
  const from = cx.lineStart + line.pos;
  const labelEnd = from + length - 2;
  cx.startComposite("FootnoteDefinition", line.pos, DEFINITION_INDENT);
  cx.addElement(cx.elt("FootnoteMark", from, from + 2));
  cx.addElement(cx.elt("FootnoteLabel", from + 2, labelEnd));
  cx.addElement(cx.elt("FootnoteMark", labelEnd, labelEnd + 2));
  // Its text starts after the mark, on the same line.
  line.moveBase(line.skipSpace(line.pos + length));
  return null;
}

/** Whether `line` goes on the definition above it, as in a list item. */
function continueDefinition(_cx: BlockContext, line: Line, value: number) {
  if (line.next !== -1 && line.indent < line.baseIndent + value) return false;
  line.moveBaseColumn(line.baseIndent + value);
  return true;
}

/** A footnote definition, `[^label]: text`. */
export interface FootnoteDefinition {
  label: string;
  /** Where it starts and ends, its lines below it included. */
  from: number;
  to: number;
  /** Where "[^label]:" ends, and where its text starts. */
  markTo: number;
  textFrom: number;
}

/** The footnotes of a note, as its references and definitions tie them. */
export interface NoteFootnotes {
  /**
   * The number a footnote shows as, by its label: footnotes count from 1
   * in the order the note first refers to them. Only labels with a
   * definition have one; an inline footnote counts where it stands.
   */
  numbers: Map<string, number>;
  /** The number of each inline footnote, by its start. */
  inline: Map<number, number>;
  /** The definition of each label: of two with one label, the first. */
  definitions: Map<string, FootnoteDefinition>;
  /** Where the references to each label start, in order. */
  references: Map<string, number[]>;
}

/**
 * The footnotes of a note, from its syntax tree; `read` gives the text
 * between two offsets. As in Obsidian, a reference to a label with no
 * definition is no footnote: it has no number, and reads as written.
 */
export function noteFootnotes(
  tree: Tree,
  read: (from: number, to: number) => string,
): NoteFootnotes {
  const definitions = new Map<string, FootnoteDefinition>();
  for (const node of tree.topNode.getChildren("FootnoteDefinition")) {
    const label = node.getChild("FootnoteLabel");
    const marks = node.getChildren("FootnoteMark");
    if (label === null || marks.length < 2) continue;
    const name = read(label.from, label.to);
    if (definitions.has(name)) continue;
    const markTo = marks[1].to;
    const text = read(markTo, node.to);
    definitions.set(name, {
      label: name,
      from: node.from,
      to: node.to,
      markTo,
      textFrom: markTo + (text.length - text.trimStart().length),
    });
  }
  const numbers = new Map<string, number>();
  const inline = new Map<number, number>();
  const references = new Map<string, number[]>();
  tree.iterate({
    enter({ name, node }) {
      if (name === "InlineFootnote") {
        inline.set(node.from, numbers.size + inline.size + 1);
      } else if (name === "FootnoteReference") {
        const label = node.getChild("FootnoteLabel");
        if (label === null) return false;
        const text = read(label.from, label.to);
        if (!definitions.has(text)) return false;
        if (!numbers.has(text)) {
          numbers.set(text, numbers.size + inline.size + 1);
        }
        const starts = references.get(text) ?? [];
        starts.push(node.from);
        references.set(text, starts);
        return false;
      }
    },
  });
  return { numbers, inline, definitions, references };
}

/**
 * The text of a definition, its lines below it moved back by the indent
 * that makes them part of it.
 */
export function footnoteText(
  definition: FootnoteDefinition,
  read: (from: number, to: number) => string,
): string {
  return read(definition.textFrom, definition.to)
    .split("\n")
    .map((line, i) => (i === 0 ? line : line.replace(/^(?: {1,4}|\t)/, "")))
    .join("\n")
    .trimEnd();
}
