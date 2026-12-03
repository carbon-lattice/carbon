import type { ChangeSpec } from "@codemirror/state";
import type { Cell, Row, TableModel } from "./table-model";
import type { Place, RangeBounds } from "./table-places";

/*
 * The cells of a table model, as plain values: a row and a cell by their
 * place, the change that writes a cell into the note, and the text of a
 * range of cells as a spreadsheet takes it.
 */

/** A row of the table: -1 for the header. */
export function rowOf(model: TableModel, row: number): Row | undefined {
  return row === -1 ? model.header : model.rows[row];
}

/** The cell at `place`, if the row has one there. */
export function cellOf(model: TableModel, place: Place): Cell | undefined {
  return rowOf(model, place.row)?.cells[place.column];
}

/**
 * The change that gives the cell at `place` the Markdown `text`, in a
 * table that starts at `start` in the note; `null` if nothing changes. A
 * cell past the end of a short row is added, with empty ones before it.
 */
export function cellChange(
  model: TableModel,
  start: number,
  place: Place,
  text: string,
): ChangeSpec | null {
  const cell = cellOf(model, place);
  if (cell !== undefined) {
    if (text === cell.raw) return null;
    if (cell.from < cell.to) {
      return { from: start + cell.from, to: start + cell.to, insert: text };
    }
    return {
      from: start + cell.gapFrom,
      to: start + cell.gapTo,
      insert: ` ${text} `,
    };
  }
  const row = rowOf(model, place.row);
  if (row === undefined || text === "") return null;
  return {
    from: start + row.end,
    insert:
      (row.closed ? "" : " |") +
      "  |".repeat(place.column - row.cells.length) +
      ` ${text} |`,
  };
}

/**
 * The Markdown of the cells in `bounds`, as rows of text split by tabs, as
 * a spreadsheet takes them; "" for no range.
 */
export function rangeText(
  model: TableModel,
  bounds: RangeBounds | null,
): string {
  if (bounds === null) return "";
  const lines: string[] = [];
  for (let row = bounds.top; row <= bounds.bottom; row++) {
    const cells: string[] = [];
    for (let column = bounds.left; column <= bounds.right; column++) {
      cells.push(cellOf(model, { row, column })?.raw ?? "");
    }
    lines.push(cells.join("\t"));
  }
  return lines.join("\n");
}
