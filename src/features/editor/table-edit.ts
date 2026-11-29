import { syntaxTree } from "@codemirror/language";
import type { ChangeSpec, EditorState } from "@codemirror/state";

/**
 * What the menu of a table does to the row or the column of the cell it
 * was opened on (`EditorContextMenu`).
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
  | "columnDelete";

/** A cell of a table in the note: its row, -1 for the header, and column. */
export interface TableCellRef {
  /** Where the first line of the table starts. */
  from: number;
  row: number;
  column: number;
}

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
): TableCellRef | null {
  const top = syntaxTree(state).topNode;
  for (let node = top.firstChild; node !== null; node = node.nextSibling) {
    if (node.from > pos) break;
    if (node.name !== "Table" || node.to < pos) continue;
    const table = tableLines(state, node.from);
    if (table === null || pos > table.to) return null;
    const line = state.doc.lineAt(pos);
    const index = line.number - state.doc.lineAt(node.from).number;
    const columns = splitRow(table.lines[0]!).cells.length;
    return {
      from: node.from,
      row: index < 2 ? -1 : index - 2,
      column: Math.min(
        columnAt(line.text.slice(0, pos - line.from)),
        columns - 1,
      ),
    };
  }
  return null;
}

/** Which actions can be done on a cell of a table of `rows` and `columns`. */
export function tableActions(
  cell: { row: number; column: number },
  size: { rows: number; columns: number },
): Record<TableAction, boolean> {
  const body = cell.row >= 0;
  return {
    rowAbove: body,
    rowBelow: true,
    rowUp: cell.row > 0,
    rowDown: body && cell.row < size.rows - 1,
    rowDuplicate: body,
    rowDelete: body,
    columnLeft: true,
    columnRight: true,
    columnMoveLeft: cell.column > 0,
    columnMoveRight: cell.column < size.columns - 1,
    columnDuplicate: true,
    columnDelete: size.columns > 1,
  };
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
  cell: TableCellRef,
  action: TableAction,
): ChangeSpec | null {
  const table = tableLines(state, cell.from);
  if (table === null) return null;
  const lines = editTable(table.lines, cell.row, cell.column, action);
  if (lines === null) return null;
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
    cell.from +
    old.slice(0, index).reduce((sum, line) => sum + line.length + 1, 0);
  const removed = old.slice(start, old.length - end);
  const added = lines.slice(start, lines.length - end);
  if (removed.length === 0 && added.length === 0) return null;
  if (removed.length === 0) {
    // Only lines added: before the line at `start`, or after the last.
    return start < old.length
      ? { from: lineFrom(start), insert: added.join("\n") + "\n" }
      : { from: table.to, insert: "\n" + added.join("\n") };
  }
  const from = lineFrom(start);
  const to = from + removed.join("\n").length;
  if (added.length > 0) return { from, to, insert: added.join("\n") };
  // Only lines taken away, with the line break before them, or after.
  return start > 0 ? { from: from - 1, to } : { from, to: to + 1 };
}

/**
 * The lines of a table, header and delimiter row first, with `action`
 * done on the cell at `row` (-1 for the header) and `column`.
 */
export function editTable(
  lines: readonly string[],
  row: number,
  column: number,
  action: TableAction,
): string[] | null {
  const columns = splitRow(lines[0] ?? "").cells.length;
  const rows = lines.length - 2;
  if (columns === 0 || rows < 0) return null;
  if (!tableActions({ row, column }, { rows, columns })[action]) return null;
  const result = [...lines];
  // The line of the row: the header is the first, the body after the
  // delimiter row.
  const line = row === -1 ? 0 : row + 2;
  const empty = "|" + "   |".repeat(columns);
  switch (action) {
    case "rowAbove":
      result.splice(line, 0, empty);
      return result;
    case "rowBelow":
      result.splice(row === -1 ? 2 : line + 1, 0, empty);
      return result;
    case "rowUp":
    case "rowDown": {
      const other = line + (action === "rowUp" ? -1 : 1);
      [result[line], result[other]] = [result[other]!, result[line]!];
      return result;
    }
    case "rowDuplicate":
      result.splice(line + 1, 0, result[line]!);
      return result;
    case "rowDelete":
      result.splice(line, 1);
      return result;
  }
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
      case "columnRight": {
        const at = column + (action === "columnRight" ? 1 : 0);
        fill(at);
        cells.splice(at, 0, blank);
        break;
      }
      case "columnMoveLeft":
      case "columnMoveRight": {
        const other = column + (action === "columnMoveRight" ? 1 : -1);
        fill(Math.max(column, other) + 1);
        [cells[column], cells[other]] = [cells[other]!, cells[column]!];
        break;
      }
      case "columnDuplicate":
        fill(column + 1);
        cells.splice(column + 1, 0, cells[column]!);
        break;
      case "columnDelete":
        if (column < cells.length) cells.splice(column, 1);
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
