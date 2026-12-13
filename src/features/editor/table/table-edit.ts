import { syntaxTree } from "@codemirror/language";
import type { ChangeSpec, EditorState } from "@codemirror/state";

/**
 * What the menu of a table does to the rows or the columns of the cells
 * it was opened on (`EditorContextMenu`).
 */
export type TableAction =
  | "rowAbove"
  | "rowBelow"
  | "rowUp"
  | "rowDown"
  | "rowDuplicate"
  | "rowDelete"
  | "columnLeft"
  | "columnRight"
  | "columnMoveLeft"
  | "columnMoveRight"
  | "columnDuplicate"
  | "columnDelete"
  | "numberRows";

/**
 * Cells of a table in the note: the one clicked, or the rectangle of the
 * cells selected it was in. Rows count from the first below the header,
 * which is -1.
 */
export interface TableSpan {
  /** Where the first line of the table starts. */
  from: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** The rows and columns of a span, without where its table is. */
export type SpanBounds = Omit<TableSpan, "from">;

/** "^id" under a table names it (`blockIds`): it is no row. */
const BLOCK_ID_LINE = /^\s*\^[A-Za-z0-9-]+\s*$/;

/**
 * The lines of the table that starts at `from`, without a block id under
 * it, and where they end; null if no table at the top level starts there.
 */
function tableLines(
  state: EditorState,
  from: number,
): { lines: string[]; to: number } | null {
  const top = syntaxTree(state).topNode;
  for (let node = top.firstChild; node !== null; node = node.nextSibling) {
    if (node.from > from) break;
    if (node.name !== "Table" || node.from !== from) continue;
    const lines = state.sliceDoc(node.from, node.to).split("\n");
    if (lines.length > 2 && BLOCK_ID_LINE.test(lines.at(-1)!)) lines.pop();
    return { lines, to: node.from + lines.join("\n").length };
  }
  return null;
}

/**
 * The cell of a table at the top level of the note under `pos`, as in a
 * table shown as Markdown; the delimiter row counts as the header.
 */
export function tableCellAtPos(
  state: EditorState,
  pos: number,
): TableSpan | null {
  const top = syntaxTree(state).topNode;
  for (let node = top.firstChild; node !== null; node = node.nextSibling) {
    if (node.from > pos) break;
    if (node.name !== "Table" || node.to < pos) continue;
    const table = tableLines(state, node.from);
    if (table === null || pos > table.to) return null;
    const line = state.doc.lineAt(pos);
    const index = line.number - state.doc.lineAt(node.from).number;
    const columns = splitRow(table.lines[0]!).cells.length;
    const row = index < 2 ? -1 : index - 2;
    const column = Math.min(
      columnAt(line.text.slice(0, pos - line.from)),
      columns - 1,
    );
    return {
      from: node.from,
      top: row,
      bottom: row,
      left: column,
      right: column,
    };
  }
  return null;
}

/**
 * Which actions can be done on cells of a table of `rows` and `columns`.
 * The header stays where it is, and at least one column is left.
 */
export function tableActions(
  span: SpanBounds,
  size: { rows: number; columns: number },
): Record<TableAction, boolean> {
  const body = span.top >= 0;
  return {
    rowAbove: body,
    rowBelow: true,
    rowUp: span.top > 0,
    rowDown: body && span.bottom < size.rows - 1,
    rowDuplicate: body,
    rowDelete: body,
    columnLeft: true,
    columnRight: true,
    columnMoveLeft: span.left > 0,
    columnMoveRight: span.right < size.columns - 1,
    columnDuplicate: true,
    columnDelete: span.right - span.left + 1 < size.columns,
    numberRows: true,
  };
}

/**
 * Where the cells of a span are once `action` is done on them, so their
 * selection goes with them; null when they are deleted.
 */
export function spanAfter(
  span: SpanBounds,
  action: TableAction,
): SpanBounds | null {
  const rows = (by: number) => ({
    ...span,
    top: span.top + by,
    bottom: span.bottom + by,
  });
  const columns = (by: number) => ({
    ...span,
    left: span.left + by,
    right: span.right + by,
  });
  switch (action) {
    case "rowAbove":
    case "rowDown":
      return rows(1);
    case "rowUp":
      return rows(-1);
    case "columnLeft":
    case "columnMoveRight":
    case "numberRows":
      return columns(1);
    case "columnMoveLeft":
      return columns(-1);
    case "rowDelete":
    case "columnDelete":
      return null;
    default:
      return span;
  }
}

/** How many rows, without the header, and columns the table has. */
export function tableSize(
  state: EditorState,
  from: number,
): { rows: number; columns: number } | null {
  const table = tableLines(state, from);
  if (table === null) return null;
  return {
    rows: table.lines.length - 2,
    columns: splitRow(table.lines[0]!).cells.length,
  };
}

/**
 * The change that does `action` on the table of `cell`, only over the
 * lines it changes, so a cursor in the table stays in it. Null if the
 * table is not there any more or the action cannot be done.
 */
export function tableChange(
  state: EditorState,
  span: TableSpan,
  action: TableAction,
): ChangeSpec | null {
  const table = tableLines(state, span.from);
  if (table === null) return null;
  const lines = editTable(table.lines, span, action);
  return lines === null ? null : linesChange(span.from, table, lines);
}

/**
 * A row (by its place below the header, which is -1) or a column, of a
 * table.
 */
export type TableAxis = "row" | "column";

/**
 * The change that moves the row or the column at `from` of the table
 * that starts at `tableFrom` so it ends up at `to`; null if the table is
 * not there or nothing moves.
 */
export function tableMove(
  state: EditorState,
  tableFrom: number,
  axis: TableAxis,
  from: number,
  to: number,
): ChangeSpec | null {
  const table = tableLines(state, tableFrom);
  if (table === null) return null;
  const lines = moveInTable(table.lines, axis, from, to);
  return lines === null ? null : linesChange(tableFrom, table, lines);
}

/**
 * The lines of a table with a row, or a column, moved from `from` to
 * `to`. The header is row -1: moved, the row that comes first takes its
 * place, the delimiter row staying under it with the alignments of the
 * columns. Null if either place is not in the table, or they are the same.
 */
export function moveInTable(
  lines: readonly string[],
  axis: TableAxis,
  from: number,
  to: number,
): string[] | null {
  const columns = splitRow(lines[0] ?? "").cells.length;
  const rows = lines.length - 2;
  const first = axis === "row" ? -1 : 0;
  const count = axis === "row" ? rows : columns;
  if (from === to || from < first || to < first) return null;
  if (from >= count || to >= count) return null;
  if (axis === "row") {
    // The header and the body in one list, the delimiter row left out.
    const list = [lines[0]!, ...lines.slice(2)];
    list.splice(to + 1, 0, ...list.splice(from + 1, 1));
    const [header, ...body] = list;
    if (header === lines[0]) return [header!, lines[1]!, ...body];
    return [...headerOf(header!, lines[1]!, columns), ...body];
  }
  const result = [...lines];
  return result.map((text, index) => {
    const parsed = splitRow(text);
    const { cells } = parsed;
    // A row may have fewer cells than the header: empty ones fill it.
    while (cells.length < columns) cells.push(index === 1 ? " --- " : "   ");
    cells.splice(to, 0, ...cells.splice(from, 1));
    return joinRow(parsed.indent, cells);
  });
}

/**
 * A row of the body come to be the header, and the delimiter row under
 * it, with as many cells as each other: a table whose header and
 * delimiter row differ is no table. A short row is filled with empty
 * cells; a long one keeps its cells, the delimiter row given more.
 */
function headerOf(
  row: string,
  delimiter: string,
  columns: number,
): [string, string] {
  const header = splitRow(row);
  const line = splitRow(delimiter);
  if (header.cells.length === columns) return [row, delimiter];
  while (header.cells.length < columns) header.cells.push("   ");
  while (line.cells.length < header.cells.length) line.cells.push(" --- ");
  return [
    joinRow(header.indent, header.cells),
    joinRow(line.indent, line.cells),
  ];
}

/**
 * The change from the lines of a table to `lines`, only over the lines
 * that differ, so a cursor in the table stays in it.
 */
function linesChange(
  from: number,
  table: { lines: string[]; to: number },
  lines: string[],
): ChangeSpec | null {
  // The lines the same at the start and at the end are left as they are.
  const old = table.lines;
  let start = 0;
  while (
    start < old.length &&
    start < lines.length &&
    old[start] === lines[start]
  ) {
    start++;
  }
  let end = 0;
  while (
    end < old.length - start &&
    end < lines.length - start &&
    old[old.length - 1 - end] === lines[lines.length - 1 - end]
  ) {
    end++;
  }
  const lineFrom = (index: number) =>
    from + old.slice(0, index).reduce((sum, line) => sum + line.length + 1, 0);
  const removed = old.slice(start, old.length - end);
  const added = lines.slice(start, lines.length - end);
  if (removed.length === 0 && added.length === 0) return null;
  if (removed.length === 0) {
    // Only lines added: before the line at `start`, or after the last.
    return start < old.length
      ? { from: lineFrom(start), insert: added.join("\n") + "\n" }
      : { from: table.to, insert: "\n" + added.join("\n") };
  }
  const changeFrom = lineFrom(start);
  const to = changeFrom + removed.join("\n").length;
  if (added.length > 0) {
    return { from: changeFrom, to, insert: added.join("\n") };
  }
  // Only lines taken away, with the line break before them, or after.
  return start > 0
    ? { from: changeFrom - 1, to }
    : { from: changeFrom, to: to + 1 };
}

/**
 * The lines of a table, header and delimiter row first, with `action`
 * done on the rows or the columns of `span`.
 */
export function editTable(
  lines: readonly string[],
  span: SpanBounds,
  action: TableAction,
): string[] | null {
  const columns = splitRow(lines[0] ?? "").cells.length;
  const rows = lines.length - 2;
  if (columns === 0 || rows < 0) return null;
  if (!tableActions(span, { rows, columns })[action]) return null;
  const result = [...lines];
  // The lines of the rows: the header is the first, the body after the
  // delimiter row.
  const top = span.top === -1 ? 0 : span.top + 2;
  const bottom = span.bottom === -1 ? 0 : span.bottom + 2;
  const count = bottom - top + 1;
  const empty = "|" + "   |".repeat(columns);
  switch (action) {
    case "rowAbove":
      result.splice(top, 0, empty);
      return result;
    case "rowBelow":
      result.splice(bottom === 0 ? 2 : bottom + 1, 0, empty);
      return result;
    case "rowUp":
      // The row above goes below the rows moved.
      result.splice(bottom, 0, ...result.splice(top - 1, 1));
      return result;
    case "rowDown":
      result.splice(top, 0, ...result.splice(bottom + 1, 1));
      return result;
    case "rowDuplicate":
      result.splice(bottom + 1, 0, ...result.slice(top, bottom + 1));
      return result;
    case "rowDelete":
      result.splice(top, count);
      return result;
  }
  const { left, right } = span;
  return result.map((text, index) => {
    const parsed = splitRow(text);
    const cells = parsed.cells;
    const delimiter = index === 1;
    const blank = delimiter ? " --- " : "   ";
    // A row may have fewer cells than the header: empty ones fill it to
    // the cells moved.
    const fill = (count: number) => {
      while (cells.length < count) cells.push(blank);
    };
    switch (action) {
      case "columnLeft":
        fill(left);
        cells.splice(left, 0, blank);
        break;
      case "columnRight":
        fill(right + 1);
        cells.splice(right + 1, 0, blank);
        break;
      case "columnMoveLeft":
        // The column on the left goes to the right of the ones moved.
        fill(right + 1);
        cells.splice(right, 0, ...cells.splice(left - 1, 1));
        break;
      case "columnMoveRight":
        fill(right + 2);
        cells.splice(left, 0, ...cells.splice(right + 1, 1));
        break;
      case "columnDuplicate":
        fill(right + 1);
        cells.splice(right + 1, 0, ...cells.slice(left, right + 1));
        break;
      case "columnDelete":
        cells.splice(left, right - left + 1);
        break;
      case "numberRows":
        // A column first: "#" over the numbers of the rows of the body.
        cells.unshift(
          index === 0 ? " # " : delimiter ? blank : ` ${index - 1} `,
        );
        break;
    }
    return joinRow(parsed.indent, cells);
  });
}

/**
 * The cells of a line of a table, split at each "|" not escaped, as the
 * parser splits them, with the spaces around their text. A "|" at the
 * start or the end closes no cell.
 */
export function splitRow(line: string): { indent: string; cells: string[] } {
  const indent = /^\s*/.exec(line)![0];
  const cells: string[] = [];
  let cell = "";
  let escaped = false;
  let first = true;
  for (const char of line.slice(indent.length)) {
    if (char === "|" && !escaped) {
      if (!first || cell.trim() !== "") cells.push(cell);
      cell = "";
      first = false;
    } else cell += char;
    escaped = !escaped && char === "\\";
  }
  if (cell.trim() !== "") cells.push(cell);
  return { indent, cells };
}

/** The column a point is in, from the text of its line before it. */
function columnAt(before: string): number {
  let pipes = 0;
  let escaped = false;
  for (const char of before) {
    if (char === "|" && !escaped) pipes++;
    escaped = !escaped && char === "\\";
  }
  // A "|" the line starts with closes no cell.
  return Math.max(pipes - (before.trimStart().startsWith("|") ? 1 : 0), 0);
}

/**
 * A line of a table from its cells, between "|" at the start and the end:
 * without them, an empty first cell would not count as one.
 */
function joinRow(indent: string, cells: string[]): string {
  return `${indent}|${cells.join("|")}|`;
}
