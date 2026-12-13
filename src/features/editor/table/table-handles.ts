/*
 * The handles around a drawn table, in the room left for them around it
 * (`.cm-table-pad`): on the left of the row under the pointer and above
 * its column, a handle that selects the row or the column on a click and
 * moves it when dragged; on the right and below, a long button that adds
 * a column or a row. They are in the box the table scrolls in, so they
 * scroll with it.
 */
import { t } from "../../i18n/i18n";
import { dropTarget, itemAt, type Span } from "./table-drag";
import type { TableAxis } from "./table-edit";

/** What the handles need from the drawn table they are around. */
export interface HandleHost {
  /** The box the table scrolls in: the handles are placed in it. */
  readonly dom: HTMLElement;
  readonly table: HTMLTableElement;
  /** Whether the table can be changed. */
  editable(): boolean;
  /** Selects the whole row (by its place below the header) or column. */
  select(axis: TableAxis, index: number): void;
  move(axis: TableAxis, from: number, to: number): void;
  /** Adds a row below the last, or a column after the last. */
  add(axis: TableAxis): void;
}

/** How far a handle stands from the table. */
const GAP = 3;
/** How thick a handle and a button are, across the table's edge. */
const THICK = 12;
/**
 * The room for the handles on the left and the right of the table. The
 * box the table scrolls in reaches as far into the margin of the note
 * (`.cm-table-scroll`), so the table lines up with the text.
 */
export const PAD_LEFT = THICK + GAP + 2;
export const PAD_RIGHT = THICK + GAP + 4;

/** How far the pointer goes before a press on a handle is a drag. */
const DRAG_START = 4;
/** How near the edge of the box a dragged column scrolls it. */
const SCROLL_EDGE = 32;

const PLUS =
  '<svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>';

export class TableHandles {
  private readonly rowGrip: HTMLElement;
  private readonly columnGrip: HTMLElement;
  private readonly addRow: HTMLElement;
  private readonly addColumn: HTMLElement;
  private readonly dropLine: HTMLElement;
  /** The row (-1 the header) and the column under the pointer. */
  private row: number | null = null;
  private column: number | null = null;
  /** Whether the pointer is past the right edge or below the table. */
  private pastRight = false;
  private pastBottom = false;
  private dragging = false;

  constructor(private readonly host: HandleHost) {
    this.rowGrip = handle("cm-table-grip cm-table-grip-row");
    this.columnGrip = handle("cm-table-grip cm-table-grip-column");
    this.addRow = handle("cm-table-add cm-table-add-row", t("table.addRow"));
    this.addColumn = handle(
      "cm-table-add cm-table-add-column",
      t("table.addColumn"),
    );
    this.addRow.innerHTML = this.addColumn.innerHTML = PLUS;
    this.dropLine = handle("cm-table-drop");
    host.dom.append(
      this.rowGrip,
      this.columnGrip,
      this.addRow,
      this.addColumn,
      this.dropLine,
    );

    host.dom.addEventListener("mousemove", (event) => {
      if (this.dragging) return;
      this.follow(event.clientX, event.clientY);
    });
    host.dom.addEventListener("mouseleave", () => {
      if (this.dragging) return;
      this.row = this.column = null;
      this.pastRight = this.pastBottom = false;
      this.refresh();
    });
    this.grip(this.rowGrip, "row");
    this.grip(this.columnGrip, "column");
    this.button(this.addRow, "row");
    this.button(this.addColumn, "column");
  }

  /** Puts the handles where the table is drawn now, as after a change. */
  refresh(): void {
    const { table } = this.host;
    const rows = this.rows();
    const columns = this.columns();
    const show = this.host.editable();
    if (this.row !== null && this.row >= rows.length - 1) this.row = null;
    if (this.column !== null && this.column >= columns.length) {
      this.column = null;
    }
    const box = table.getBoundingClientRect();
    const lastRow = rows.length - 2;
    const lastColumn = columns.length - 1;

    // The header too: moved, a row of the body takes its place.
    const row = show ? this.row : null;
    this.toggle(this.rowGrip, row !== null || this.isDragging("row"));
    if (row !== null) {
      const { start, end } = rows[row + 1]!;
      this.place(this.rowGrip, {
        left: box.left - GAP - THICK,
        top: start,
        width: THICK,
        height: end - start,
      });
    }
    const column = show ? this.column : null;
    this.toggle(this.columnGrip, column !== null || this.isDragging("column"));
    if (column !== null) {
      const { start, end } = columns[column]!;
      this.place(this.columnGrip, {
        left: start,
        top: box.top - GAP - THICK,
        width: end - start,
        height: THICK,
      });
    }
    const addColumn =
      show &&
      !this.dragging &&
      (this.pastRight || (this.column !== null && this.column === lastColumn));
    this.toggle(this.addColumn, addColumn);
    if (addColumn) {
      this.place(this.addColumn, {
        left: box.right + GAP,
        top: box.top,
        width: THICK,
        height: box.height,
      });
    }
    const addRow =
      show &&
      !this.dragging &&
      (this.pastBottom || (this.row !== null && this.row === lastRow));
    this.toggle(this.addRow, addRow);
    if (addRow) {
      this.place(this.addRow, {
        left: box.left,
        top: box.bottom + GAP,
        width: box.width,
        height: THICK,
      });
    }
  }

  /** The row and the column under the pointer, and the handles for them. */
  private follow(x: number, y: number): void {
    const box = this.host.table.getBoundingClientRect();
    const row = itemAt(this.rows(), y);
    const column = itemAt(this.columns(), x);
    this.row = row === null ? null : row - 1;
    this.column = column;
    this.pastRight = x >= box.right && y >= box.top && y < box.bottom;
    this.pastBottom = y >= box.bottom && x >= box.left && x < box.right;
    this.refresh();
  }

  /**
   * A press on a grip: a click selects its row or column, a drag moves it
   * to where it is let go, a line showing where meanwhile.
   */
  private grip(element: HTMLElement, axis: TableAxis): void {
    element.addEventListener("mousedown", (event) => {
      if (event.button !== 0 || !this.host.editable()) return;
      const from = axis === "row" ? this.row : this.column;
      // The header is row -1.
      if (from === null || from < (axis === "row" ? -1 : 0)) return;
      event.preventDefault();
      event.stopPropagation();
      const startX = event.clientX;
      const startY = event.clientY;
      let target = from;
      const move = (event: MouseEvent) => {
        const along = axis === "row" ? event.clientY : event.clientX;
        if (!this.dragging) {
          const moved = Math.hypot(
            event.clientX - startX,
            event.clientY - startY,
          );
          if (moved < DRAG_START) return;
          this.dragging = true;
          this.host.dom.classList.add("cm-table-dragging");
          this.host.dom.dataset.dragging = axis;
          this.host.select(axis, from);
        }
        if (axis === "column") this.scrollNear(event.clientX);
        // The rows with the header first, so counted from it, one up.
        const shift = axis === "row" ? 1 : 0;
        const items = axis === "row" ? this.rows() : this.columns();
        const drop = dropTarget(items, along, from + shift);
        if (drop === null) return;
        target = drop.index - shift;
        this.showDrop(axis, drop.edge);
      };
      const up = () => {
        document.removeEventListener("mousemove", move);
        document.removeEventListener("mouseup", up);
        const dragged = this.dragging;
        this.dragging = false;
        this.host.dom.classList.remove("cm-table-dragging");
        delete this.host.dom.dataset.dragging;
        this.toggle(this.dropLine, false);
        if (!dragged) this.host.select(axis, from);
        else if (target !== from) {
          if (axis === "row") this.row = target;
          else this.column = target;
          this.host.move(axis, from, target);
        }
        this.refresh();
      };
      document.addEventListener("mousemove", move);
      document.addEventListener("mouseup", up);
    });
  }

  /** A button that adds a row or a column. */
  private button(element: HTMLElement, axis: TableAxis): void {
    // Not taking the focus from a cell being edited before the click.
    element.addEventListener("mousedown", (event) => {
      if (event.button === 0) event.preventDefault();
    });
    element.addEventListener("click", () => {
      if (this.host.editable()) this.host.add(axis);
    });
  }

  private isDragging(axis: TableAxis): boolean {
    return this.dragging && this.host.dom.dataset.dragging === axis;
  }

  /** The line across the table where the dragged row or column would go. */
  private showDrop(axis: TableAxis, edge: number): void {
    const box = this.host.table.getBoundingClientRect();
    this.toggle(this.dropLine, true);
    this.place(
      this.dropLine,
      axis === "row"
        ? { left: box.left, top: edge - 1, width: box.width, height: 2 }
        : { left: edge - 1, top: box.top, width: 2, height: box.height },
    );
  }

  /** Scrolls a wide table while a column is dragged near its edge. */
  private scrollNear(x: number): void {
    const { dom } = this.host;
    const box = dom.getBoundingClientRect();
    if (x < box.left + SCROLL_EDGE) dom.scrollLeft -= 12;
    else if (x > box.right - SCROLL_EDGE) dom.scrollLeft += 12;
  }

  /** The header and the rows of the body, top to bottom on the screen. */
  private rows(): Span[] {
    const { table } = this.host;
    const rows = [table.tHead!.rows[0], ...Array.from(table.tBodies[0]!.rows)];
    return rows.flatMap((tr) => {
      if (tr === undefined) return [];
      const box = tr.getBoundingClientRect();
      return [{ start: box.top, end: box.bottom }];
    });
  }

  /** The columns, by the cells of the header, left to right. */
  private columns(): Span[] {
    const header = this.host.table.tHead!.rows[0];
    if (header === undefined) return [];
    return Array.from(header.cells, (cell) => {
      const box = cell.getBoundingClientRect();
      return { start: box.left, end: box.right };
    });
  }

  private toggle(element: HTMLElement, shown: boolean): void {
    element.classList.toggle("cm-table-handle-shown", shown);
  }

  /**
   * Puts an element at a place on the screen, in the box the table
   * scrolls in, so it scrolls with the table.
   */
  private place(
    element: HTMLElement,
    at: { left: number; top: number; width: number; height: number },
  ): void {
    const { dom } = this.host;
    const origin = dom.getBoundingClientRect();
    element.style.left = `${at.left - origin.left + dom.scrollLeft}px`;
    element.style.top = `${at.top - origin.top + dom.scrollTop}px`;
    element.style.width = `${at.width}px`;
    element.style.height = `${at.height}px`;
  }
}

function handle(className: string, title?: string): HTMLElement {
  const element = document.createElement("div");
  element.className = `cm-table-handle ${className}`;
  if (title !== undefined) element.title = title;
  return element;
}

/** The look of the handles, for the theme of tables. */
export const handleStyles = {
  // The room around the table that the handles are in, no wider than the
  // note while the table can wrap to fit it.
  ".cm-table-pad": {
    boxSizing: "border-box",
    width: "fit-content",
    maxWidth: "100%",
    padding: `${THICK + GAP + 2}px ${PAD_RIGHT}px ${THICK + GAP + 4}px ${PAD_LEFT}px`,
  },
  ".cm-table-wide .cm-table-pad": { minWidth: "100%" },
  ".cm-table-handle": {
    position: "absolute",
    display: "none",
    boxSizing: "border-box",
    userSelect: "none",
  },
  ".cm-table-handle.cm-table-handle-shown": { display: "flex" },
  ".cm-table-grip": {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "4px",
    color: "var(--cb-faint)",
    cursor: "grab",
  },
  ".cm-table-grip:hover, .cm-table-dragging .cm-table-grip": {
    backgroundColor: "var(--cb-raise)",
    color: "var(--cb-fg)",
  },
  ".cm-table-dragging, .cm-table-dragging *": { cursor: "grabbing" },
  // Dots to take hold of: two columns of three, or two rows of three.
  ".cm-table-grip::before": {
    content: '""',
    backgroundImage:
      "radial-gradient(circle, currentColor 1px, transparent 1.5px)",
    backgroundSize: "4px 4px",
  },
  ".cm-table-grip-row::before": { width: "8px", height: "12px" },
  ".cm-table-grip-column::before": { width: "12px", height: "8px" },
  ".cm-table-add": {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "4px",
    backgroundColor: "color-mix(in srgb, var(--cb-raise) 70%, transparent)",
    color: "var(--cb-faint)",
    cursor: "pointer",
    transition: "background-color 100ms, color 100ms",
  },
  ".cm-table-add:hover": {
    backgroundColor: "var(--cb-line)",
    color: "var(--cb-fg)",
  },
  ".cm-table-drop": {
    borderRadius: "1px",
    backgroundColor: "var(--cb-accent)",
    pointerEvents: "none",
  },
};
