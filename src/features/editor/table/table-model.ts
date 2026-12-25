/*
 * A table of a note read from its syntax tree into rows of cells, each
 * cell as inline pieces, for the drawn table to show.
 */
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { wikiLinkLabel } from "../links/wiki-link";
import { mathElement, mathOf } from "../math/math-render";

/** Formatted text inside a cell: plain text, or an element around more. */
type Inline =
  | string
  | { tag: string; children: Inline[] }
  | { math: string; display: boolean };

/** One cell; its places are counted from the start of the table. */
export interface Cell {
  content: Inline[];
  /** Its Markdown, as edited in the cell. */
  raw: string;
  /** Where its text is; an empty cell's starts and ends after its "|". */
  from: number;
  to: number;
  /** Everything between its "|", spaces around the text too. */
  gapFrom: number;
  gapTo: number;
}

export interface Row {
  cells: Cell[];
  /** Where the row ends, counted from the start of the table. */
  end: number;
  /** Whether the row ends with a "|". */
  closed: boolean;
}

type Align = "left" | "center" | "right" | null;

export interface TableModel {
  header: Row;
  rows: Row[];
  /** One entry per column of the delimiter row. */
  align: Align[];
  /** How long the Markdown of the table is. */
  length: number;
}

/**
 * Whether the caret of the editor of a cell is on its first (-1) or last
 * (1) line as shown, from where the up or down key leaves it.
 */
export function onEdgeLine(view: EditorView, direction: 1 | -1): boolean {
  const { main } = view.state.selection;
  const caret = view.coordsAtPos(main.head, main.assoc < 0 ? -1 : 1);
  const edge = view.coordsAtPos(direction === -1 ? 0 : view.state.doc.length);
  if (caret === null || edge === null) return true;
  const half = (caret.bottom - caret.top) / 2;
  return direction === -1
    ? caret.top - edge.top < half
    : edge.bottom - caret.bottom < half;
}

export function appendInline(parent: HTMLElement, content: Inline[]): void {
  for (const part of content) {
    if (typeof part === "string") {
      parent.append(part);
      continue;
    }
    if ("math" in part) {
      parent.append(mathElement(part.math, part.display));
      continue;
    }
    // A link is shown by its text; it cannot be followed from here yet.
    const element =
      part.tag === "a"
        ? Object.assign(document.createElement("span"), {
            className: "cm-table-link",
          })
        : document.createElement(part.tag);
    appendInline(element, part.children);
    parent.append(element);
  }
}

export function readTable(state: EditorState, table: SyntaxNode): TableModel {
  const model: TableModel = {
    header: { cells: [], end: 0, closed: false },
    rows: [],
    align: [],
    length: table.to - table.from,
  };
  for (let node = table.firstChild; node !== null; node = node.nextSibling) {
    if (node.name === "TableHeader") {
      model.header = readRow(state, node, table.from);
    } else if (node.name === "TableRow") {
      // "^id" under a table names it (`blockIds`): it is no row.
      if (node.nextSibling === null && isBlockIdRow(state, node)) continue;
      model.rows.push(readRow(state, node, table.from));
    } else if (node.name === "TableDelimiter") {
      model.align = readAlign(state.sliceDoc(node.from, node.to));
    }
  }
  return model;
}

/** Whether a row is only a block id, as "^id" under a table reads. */
function isBlockIdRow(state: EditorState, row: SyntaxNode): boolean {
  const cells = row.getChildren("TableCell");
  return (
    cells.length === 1 &&
    row.getChild("TableDelimiter") === null &&
    cells[0]!.firstChild?.name === "BlockId" &&
    /^\s*\^[A-Za-z0-9-]+\s*$/.test(state.sliceDoc(row.from, row.to))
  );
}

/**
 * The cells of one row. The parser has no node for an empty cell, so the
 * cells are counted by the "|" between them, not by their nodes.
 */
function readRow(state: EditorState, row: SyntaxNode, tableFrom: number): Row {
  const cells: Cell[] = [];
  let text: SyntaxNode | null = null;
  let gapFrom = row.from;
  let closed = false;
  const close = (gapTo: number) => {
    const from = text?.from ?? gapFrom;
    const to = text?.to ?? gapFrom;
    cells.push({
      content: text === null ? [] : readInline(state, text),
      raw: state.sliceDoc(from, to),
      from: from - tableFrom,
      to: to - tableFrom,
      gapFrom: gapFrom - tableFrom,
      gapTo: gapTo - tableFrom,
    });
  };
  for (let node = row.firstChild; node !== null; node = node.nextSibling) {
    if (node.name === "TableCell") {
      text = node;
      closed = false;
    } else if (node.name === "TableDelimiter") {
      // The "|" a row may start with closes no cell.
      if (node.from > row.from) close(node.from);
      text = null;
      gapFrom = node.to;
      closed = true;
    }
  }
  // A row may end without a "|".
  if (text !== null) close(row.to);
  return { cells, end: row.to - tableFrom, closed };
}

/** `:---` is left, `---:` is right, `:---:` is centered. */
function readAlign(delimiterRow: string): Align[] {
  return delimiterRow
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => {
      const dashes = cell.trim();
      const left = dashes.startsWith(":");
      const right = dashes.endsWith(":");
      return left && right ? "center" : right ? "right" : left ? "left" : null;
    });
}

/** Elements drawn inside a cell, and the tag each one becomes. */
const INLINE_TAGS: Record<string, string> = {
  StrongEmphasis: "strong",
  Emphasis: "em",
  Strikethrough: "del",
  Highlight: "mark",
  InlineCode: "code",
  Link: "a",
};

/** Syntax that is not shown: the marks, and the address of a link. */
const HIDDEN = new Set([
  "EmphasisMark",
  "StrikethroughMark",
  "HighlightMark",
  "CodeMark",
  "LinkMark",
  "URL",
  "LinkTitle",
]);

/**
 * What a cell, or an element in it, shows. "\|" is how a cell holds a
 * "|", in code too, as GFM reads a table: the grammar finds it as an
 * escape in text, but code is taken as it is written, so there it is
 * read here (`code`).
 */
function readInline(
  state: EditorState,
  node: SyntaxNode,
  code = false,
): Inline[] {
  const content: Inline[] = [];
  const text = (from: number, to: number) => {
    if (from >= to) return;
    const written = state.sliceDoc(from, to);
    content.push(code ? written.replaceAll("\\|", "|") : written);
  };
  let pos = node.from;
  for (let child = node.firstChild; child !== null; child = child.nextSibling) {
    text(pos, child.from);
    const tag = INLINE_TAGS[child.name];
    if (tag) {
      content.push({
        tag,
        children: readInline(state, child, code || tag === "code"),
      });
    } else if (child.name === "WikiLink") {
      content.push({ tag: "a", children: [wikiLinkLabel(state, child)] });
    }
    // In a formula "\|" is a "|" too: its TeX is read with it.
    else if (child.name === "InlineMath" || child.name === "MathBlock") {
      const { tex, display } = mathOf(state, child);
      content.push({ math: tex.replaceAll("\\|", "|"), display });
    }
    // "\|" is how a cell holds a "|": the backslash is not shown.
    else if (child.name === "Escape") text(child.from + 1, child.to);
    else if (!HIDDEN.has(child.name)) text(child.from, child.to);
    pos = child.to;
  }
  text(pos, node.to);
  return content;
}
