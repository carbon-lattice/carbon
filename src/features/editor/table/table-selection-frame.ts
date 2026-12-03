import type { Place, RangeBounds } from "./table-places";

/*
 * The cells of a drawn table selected together, painted: the tint on each
 * and the frame in the accent around them, or around the whole table
 * while it is selected whole.
 */

/** The block inside a drawn cell that holds its content. */
export function cellContent(
  table: HTMLTableElement,
  place: Place,
): HTMLElement | null {
  const tr =
    place.row === -1 ? table.tHead!.rows[0] : table.tBodies[0]!.rows[place.row];
  return (tr?.cells[place.column]?.firstElementChild ??
    null) as HTMLElement | null;
}

/**
 * Tints the cells in `bounds` and puts `frame` around them, in `dom`, the
 * box the table scrolls in; with no range, around the table if `whole`.
 */
export function paintSelection(
  grid: HTMLTableElement,
  frame: HTMLElement,
  dom: HTMLElement,
  bounds: RangeBounds | null,
  whole: boolean,
): void {
  const columnCount = grid.tHead!.rows[0]?.cells.length ?? 0;
  const rowCount = grid.tBodies[0]!.rows.length;

  const rows = [grid.tHead!.rows[0], ...Array.from(grid.tBodies[0]!.rows)];
  rows.forEach((tr, index) => {
    if (tr === undefined) return;
    const row = index - 1;
    for (const cell of Array.from(tr.cells)) {
      cell.classList.toggle(
        "cm-table-cell-selected",
        bounds !== null &&
          row >= bounds.top &&
          row <= bounds.bottom &&
          cell.cellIndex >= bounds.left &&
          cell.cellIndex <= bounds.right,
      );
    }
  });

  frame.classList.toggle("cm-table-frame-cells", bounds !== null);
  frame.classList.toggle("cm-table-frame-whole", bounds === null && whole);
  // Placed from where the table and the cells are drawn, in the box the
  // table scrolls in, so it scrolls with them: `offsetTop` of a cell
  // counts the border of the table in WebKit, unlike other browsers.
  // Never past the table: the box would cut the frame off at the bottom
  // and could scroll for it on the right.
  const origin = dom.getBoundingClientRect();
  const table = grid.getBoundingClientRect();
  let box = {
    left: table.left,
    top: table.top,
    right: table.right,
    bottom: table.bottom,
  };
  if (bounds !== null) {
    const first = cellContent(grid, {
      row: bounds.top,
      column: bounds.left,
    })?.parentElement;
    const last = cellContent(grid, {
      row: bounds.bottom,
      column: bounds.right,
    })?.parentElement;
    if (!first || !last) return;
    // From the lines around the cells, over them: a cell has the line on
    // its right and below it; the one before it has the others. By the
    // edge of the table its border is that line.
    const from = first.getBoundingClientRect();
    const to = last.getBoundingClientRect();
    box = {
      left: Math.max(from.left - 1, table.left),
      top: Math.max(from.top - 1, table.top),
      right: Math.min(
        to.right + (bounds.right === columnCount - 1 ? 1 : 0),
        table.right,
      ),
      bottom: Math.min(
        to.bottom + (bounds.bottom === rowCount - 1 ? 1 : 0),
        table.bottom,
      ),
    };
  }
  frame.style.left = `${box.left - origin.left + dom.scrollLeft}px`;
  frame.style.top = `${box.top - origin.top + dom.scrollTop}px`;
  frame.style.width = `${box.right - box.left}px`;
  frame.style.height = `${box.bottom - box.top}px`;
}
