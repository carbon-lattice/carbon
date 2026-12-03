import { clamp } from "../../../lib/numbers";
/*
 * The places of the cells of a drawn table and the ranges of cells
 * selected together, as plain values: the drawn table keeps the state,
 * these say what it spans and where a step goes.
 */

/** A cell: its row, -1 for the header, and its column. */
export interface Place {
  row: number;
  column: number;
}

/** The rows and the columns a range of cells spans, both ends in. */
export interface RangeBounds {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * The rows and columns from `anchor` to `head` span, kept to a table of
 * `rows` rows below its header and `columns` columns.
 */
export function rangeBounds(
  range: { anchor: Place; head: Place } | null,
  rows: number,
  columns: number,
): RangeBounds | null {
  if (range === null) return null;
  const { anchor, head } = range;
  const last = rows - 1;
  const clampRow = (row: number) => clamp(row, -1, last);
  const clampColumn = (column: number) => clamp(column, 0, columns - 1);
  return {
    top: clampRow(Math.min(anchor.row, head.row)),
    bottom: clampRow(Math.max(anchor.row, head.row)),
    left: clampColumn(Math.min(anchor.column, head.column)),
    right: clampColumn(Math.max(anchor.column, head.column)),
  };
}

/** The places in `bounds`, row by row, as in the note. */
export function placesIn(bounds: RangeBounds | null): Place[] {
  if (bounds === null) return [];
  const places: Place[] = [];
  for (let row = bounds.top; row <= bounds.bottom; row++) {
    for (let column = bounds.left; column <= bounds.right; column++) {
      places.push({ row, column });
    }
  }
  return places;
}

/**
 * The cell after (1) or before (-1) `place`, row by row, in a table of
 * `rows` rows below its header and `columns` columns; `null` past its
 * ends.
 */
export function stepPlace(
  place: Place,
  direction: 1 | -1,
  rows: number,
  columns: number,
): Place | null {
  let { row, column } = place;
  column += direction;
  if (column >= columns) [row, column] = [row + 1, 0];
  if (column < 0) [row, column] = [row - 1, columns - 1];
  if (row < -1 || row >= rows) return null;
  return { row, column };
}
