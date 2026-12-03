/*
 * A table drawn in place of its Markdown: a grid of cells, each edited in
 * a small editor of its own, with cells selected, moved through by the
 * keys, and the table that holds the focus while a menu is open.
 */
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { syntaxHighlighting } from "@codemirror/language";
import { redo, standardKeymap, undo } from "@codemirror/commands";
import {
  Annotation,
  EditorState,
  Prec,
  Transaction,
  type ChangeSpec,
  type Extension,
} from "@codemirror/state";
import { drawSelection, EditorView, keymap } from "@codemirror/view";
import {
  blockId,
  footnote,
  hashtag,
  noteComment,
  wikiLink,
} from "@carbon/core";
import { markdownHighlight } from "../editor-theme";
import { codeLanguage } from "../code/code-languages";
import { livePreview } from "../live-preview/live-preview";
import { webLinkStyle } from "../links/web-link";
import {
  tableActions,
  tableChange,
  type SpanBounds,
  type TableSpan,
} from "./table-edit";
import { Cell, Row, TableModel, appendInline, onEdgeLine } from "./table-model";
import {
  placesIn,
  rangeBounds,
  stepPlace,
  type Place,
  type RangeBounds,
} from "./table-places";
import { clamp } from "../../../lib/numbers";

/**
 * A selected cell, of a whole table or of cells selected together. Over a
 * whole block the tint of selected text is too strong, so it is lighter
 * here, and the lines between the cells take it on: dark lines over the
 * tint would stand out as a grid. The frame of the accent marks the edge.
 */
export const selectedCell = {
  backgroundImage:
    "linear-gradient(color-mix(in srgb, var(--cb-accent) 16%, transparent), color-mix(in srgb, var(--cb-accent) 16%, transparent))",
  borderColor: "color-mix(in srgb, var(--cb-accent) 30%, var(--cb-line))",
};

/**
 * Marks which sides of a scrolled table have more of it out of sight, for
 * the fade on those sides: as it scrolls, and as it, its box or the note
 * changes width. `TableWidget.destroy` stops it.
 */
function watchOverflow(scroll: HTMLElement, onResize: () => void): void {
  const update = () => {
    const more = scroll.scrollWidth - scroll.clientWidth;
    scroll.classList.toggle("cm-table-more-left", scroll.scrollLeft > 1);
    scroll.classList.toggle(
      "cm-table-more-right",
      more - scroll.scrollLeft > 1,
    );
  };
  scroll.addEventListener("scroll", update, { passive: true });
  // The table too: it may grow while its box, as wide as the note, does
  // not, as when its font comes in. Then only the table tells.
  const observer = new ResizeObserver(() => {
    update();
    onResize();
  });
  observer.observe(scroll);
  if (scroll.firstElementChild !== null) {
    observer.observe(scroll.firstElementChild);
  }
  observers.set(scroll, observer);
}

const observers = new WeakMap<HTMLElement, ResizeObserver>();

export const drawnTables = new WeakMap<HTMLElement, DrawnTable>();

/** The drawn table that starts at `pos`, if there is one. */
export function drawnTableAt(view: EditorView, pos: number): DrawnTable | null {
  for (const dom of view.contentDOM.querySelectorAll<HTMLElement>(
    ".cm-table-scroll",
  )) {
    const table = drawnTables.get(dom);
    if (table !== undefined && view.posAtDOM(dom) === pos) return table;
  }
  return null;
}

/**
 * The drawn table the menu of the right button is open on: its selected
 * cells stay selected while the menu has the focus.
 */
let held: DrawnTable | null = null;

/**
 * The cells of a drawn table the menu of the right button acts on, as it
 * opens over `target`: the selected ones if it is in them, else the cell
 * it is in, the selection let go then, as text lets go of its selection
 * on a click outside it (`tableChange`).
 */
export function drawnSpanAt(
  view: EditorView,
  target: Element,
): TableSpan | null {
  const element = target.closest<HTMLTableCellElement>("th, td");
  const scroll = element?.closest<HTMLElement>(".cm-table-scroll");
  const table = scroll ? drawnTables.get(scroll) : undefined;
  if (!element || !scroll || table === undefined) return null;
  held = table;
  return { from: view.posAtDOM(scroll), ...table.spanAt(element) };
}

/**
 * Selects cells of the drawn table at `span.from` after the menu changed
 * it, if cells of it were selected, so the selection goes with them.
 */
export function selectDrawnSpan(
  view: EditorView,
  span: TableSpan | null,
  from: number,
): void {
  const table = drawnTableAt(view, from);
  if (table === null || !table.hasRange()) return;
  table.selectSpan(span);
}

/**
 * What should get the focus back as the menu of the right button shuts:
 * the drawn table it was open on if its cells are still selected, so the
 * keys act on them.
 */
export function heldTableFocus(): HTMLElement | null {
  return held?.hasRange() ? held.focusTarget : null;
}

/** The menu of the right button shut, and gave the focus back. */
export function releaseDrawnTable(): void {
  held = null;
}

/**
 * A drawn table whose cells are edited where they are. A click on a cell
 * shows its Markdown in it, to be edited as plain text; every change is
 * written into the note at once, so it is undone with the rest of the
 * note. The other cells stay drawn.
 *
 * In a cell, Tab and Shift+Tab go to the next and previous cell, Enter to
 * the one below (a new row after the last), the arrows across the edges
 * of the cell to the cells around it and out of the table, and Escape
 * shows the Markdown of the whole table, as for changing its columns.
 *
 * Cells are selected together by dragging from one to another, or by a
 * Shift+click from the cell being edited (`select`): Shift and the arrows
 * grow or shrink the selection, Delete and Backspace delete the columns
 * or the rows selected whole and empty other cells (`deleteSelected`),
 * Ctrl+C and Ctrl+X copy them as rows of text split by tabs, as a
 * spreadsheet takes them; Escape, Enter or a click edit a cell again.
 */
export class DrawnTable {
  /** The box the table scrolls in, which the widget is. */
  readonly dom: HTMLElement;
  private readonly table: HTMLTableElement;
  private editing: {
    place: Place;
    element: HTMLElement;
    /** The editor in the cell, with the Markdown of the cell. */
    view: EditorView;
  } | null = null;
  /** Cells selected together: the corners of their rectangle. */
  private range: { anchor: Place; head: Place } | null = null;
  /** Whether a selection of the note goes over the whole table. */
  private whole = false;
  /** The frame around the selected cells, or the whole table. */
  private readonly frame: HTMLElement;

  constructor(
    private readonly view: EditorView,
    private model: TableModel,
  ) {
    this.table = document.createElement("table");
    this.table.className = "cm-table";
    this.table.append(
      document.createElement("thead"),
      document.createElement("tbody"),
    );
    this.dom = document.createElement("div");
    this.dom.className = "cm-table-scroll";
    this.frame = document.createElement("div");
    this.frame.className = "cm-table-frame";
    this.dom.append(this.table, this.frame);
    // Takes the keys while cells are selected (`select`).
    this.table.tabIndex = -1;
    this.draw();
    watchOverflow(this.dom, () => this.drawSelection());

    this.table.addEventListener("mousedown", (event) => this.click(event));
    this.table.addEventListener("keydown", (event) => this.rangeKey(event));
    this.table.addEventListener("focusout", (event) => {
      if (this.range === null || held === this) return;
      if (this.table.contains(event.relatedTarget as Node | null)) return;
      this.select(null);
    });
    this.table.addEventListener("focusout", (event) => {
      const element = this.editing?.element;
      if (element === undefined) return;
      if (!element.contains(event.target as Node)) return;
      if (element.contains(event.relatedTarget as Node | null)) return;
      this.finish();
    });
  }

  update(model: TableModel): void {
    this.model = model;
    if (this.view.state.readOnly) this.finish();
    this.draw();
  }

  /** Whether a selection of the note goes over the whole table. */
  setSelected(selected: boolean): void {
    this.whole = selected;
    this.dom.classList.toggle("cm-table-selected", selected);
    this.drawSelection();
  }

  /** What takes the keys while cells are selected. */
  get focusTarget(): HTMLElement {
    return this.table;
  }

  hasRange(): boolean {
    return this.range !== null;
  }

  /**
   * The cells the menu of the right button acts on, opened on `element`:
   * the selected ones if it is one of them, else it alone, and the
   * selection is let go.
   */
  spanAt(element: HTMLTableCellElement): SpanBounds {
    const { row, column } = this.placeOf(element);
    const bounds = this.bounds();
    if (
      bounds !== null &&
      bounds.top <= row &&
      row <= bounds.bottom &&
      bounds.left <= column &&
      column <= bounds.right
    ) {
      return bounds;
    }
    this.select(null);
    return { top: row, bottom: row, left: column, right: column };
  }

  /**
   * Selects the cells of `span`, or none, where the focus is: the menu
   * that changed the table still has it, and gives it back.
   */
  selectSpan(span: SpanBounds | null): void {
    this.range =
      span === null
        ? null
        : {
            anchor: { row: span.top, column: span.left },
            head: { row: span.bottom, column: span.right },
          };
    this.drawSelection();
  }

  /** Whether it takes the whole width of the note. */
  setWide(wide: boolean): void {
    this.dom.classList.toggle("cm-table-wide", wide);
  }

  destroy(): void {
    this.editing?.view.destroy();
    this.editing = null;
    observers.get(this.dom)?.disconnect();
  }

  /** Starts editing the first cell of the header (1) or the last row (-1). */
  enter(direction: 1 | -1): void {
    const row = direction === 1 ? -1 : this.model.rows.length - 1;
    this.edit({ row, column: 0 }, "end");
  }

  private get columns(): number {
    return this.model.header.cells.length;
  }

  private row(row: number): Row | undefined {
    return row === -1 ? this.model.header : this.model.rows[row];
  }

  private cell(place: Place): Cell | undefined {
    return this.row(place.row)?.cells[place.column];
  }

  /** Where the table starts now: the text above it may have changed. */
  private get start(): number {
    return this.view.posAtDOM(this.dom);
  }

  /**
   * Brings the table in step with the model, cell by cell, the one being
   * edited keeping what is typed in it unless the note says otherwise, as
   * after an undo. A row with fewer cells than the header is drawn with
   * empty ones; cells past the header are not drawn, as GFM drops them.
   */
  private draw(): void {
    const head = this.table.tHead!;
    const body = this.table.tBodies[0]!;
    this.drawRow(head, 0, this.model.header, "th");
    this.model.rows.forEach((row, index) =>
      this.drawRow(body, index, row, "td"),
    );
    while (body.rows.length > this.model.rows.length) body.lastChild!.remove();
    this.drawSelection();
    // The row being edited went, as by an undo.
    if (this.editing !== null && !this.editing.element.isConnected) {
      this.editing.view.destroy();
      this.editing = null;
      this.view.focus();
    }
  }

  private drawRow(
    section: HTMLTableSectionElement,
    index: number,
    row: Row,
    tag: "th" | "td",
  ): void {
    const tr =
      section.rows[index] ?? section.appendChild(document.createElement("tr"));
    for (let column = 0; column < this.columns; column++) {
      let element = tr.cells[column];
      if (element === undefined) {
        element = tr.appendChild(document.createElement(tag));
        // A cell cannot be held to a width itself: a block in it can.
        const content = element.appendChild(document.createElement("div"));
        content.className = "cm-table-cell";
      }
      element.style.textAlign = this.model.align[column] ?? "";
      const content = element.firstElementChild as HTMLElement;
      const cell = row.cells[column];
      if (content === this.editing?.element) {
        const raw = cell?.raw ?? "";
        const { view } = this.editing;
        const text = view.state.doc.toString();
        if (cellText(text) !== raw) {
          view.dispatch({
            changes: { from: 0, to: text.length, insert: raw },
            selection: { anchor: raw.length },
            annotations: fromNote.of(true),
          });
        }
      } else {
        content.replaceChildren();
        appendInline(content, cell?.content ?? []);
      }
    }
    while (tr.cells.length > this.columns) tr.lastChild!.remove();
  }

  private cellElement(place: Place): HTMLElement | null {
    const tr =
      place.row === -1
        ? this.table.tHead!.rows[0]
        : this.table.tBodies[0]!.rows[place.row];
    return (tr?.cells[place.column]?.firstElementChild ??
      null) as HTMLElement | null;
  }

  /**
   * Puts an editor with the Markdown of a cell in it, and the caret at its
   * start, its end or a point on the screen. Until the caret is in it, it
   * looks as the drawn cell does, so the point is where the click was.
   */
  private edit(
    place: Place,
    caret: "start" | "end" | { x: number; y: number },
  ): void {
    if (this.view.state.readOnly) return;
    const element = this.cellElement(place);
    if (element === null) return;
    this.finish();
    const raw = this.cell(place)?.raw ?? "";
    element.replaceChildren();
    const view = new EditorView({
      parent: element,
      state: EditorState.create({ doc: raw, extensions: this.cellEditor() }),
    });
    element.parentElement!.classList.add("cm-table-editing");
    this.editing = { place, element, view };
    const anchor =
      caret === "start"
        ? 0
        : caret === "end"
          ? raw.length
          : (view.posAtCoords(caret) ?? raw.length);
    view.dispatch({ selection: { anchor } });
    view.focus();
    element.parentElement!.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }

  /** Draws the cell being edited again, as the others are. */
  private finish(): void {
    const editing = this.editing;
    if (editing === null) return;
    this.editing = null;
    const { element, place, view } = editing;
    view.destroy();
    element.parentElement?.classList.remove("cm-table-editing");
    element.replaceChildren();
    appendInline(element, this.cell(place)?.content ?? []);
  }

  /**
   * The editor of a cell: the grammar and live preview of the note, on one
   * line. What is typed in it goes into the note at once (`write`); the
   * keys of a table move between cells (`key`).
   */
  private cellEditor(): Extension {
    return [
      EditorView.lineWrapping,
      markdown({
        base: markdownLanguage,
        codeLanguages: codeLanguage,
        extensions: [wikiLink, hashtag, blockId, noteComment, footnote],
        addKeymap: false,
      }),
      syntaxHighlighting(markdownHighlight),
      livePreview,
      webLinkStyle,
      drawSelection(),
      oneLine,
      Prec.highest(
        EditorView.domEventHandlers({
          keydown: (event, view) => this.key(event, view),
        }),
      ),
      keymap.of(standardKeymap),
      EditorView.updateListener.of((update) => {
        if (
          update.docChanged &&
          !update.transactions.some((tr) => tr.annotation(fromNote))
        ) {
          this.write();
        }
      }),
      EditorView.editorAttributes.of({ class: "cm-table-cell-editor" }),
    ];
  }

  /** Writes what the cell being edited holds into the note. */
  private write(): void {
    if (this.editing === null || this.view.state.readOnly) return;
    const { place, view } = this.editing;
    const changes = this.change(place, cellText(view.state.doc.toString()));
    if (changes !== null) {
      this.view.dispatch({ changes, userEvent: "input.type" });
    }
  }

  /**
   * The change that gives a cell `text`. A cell that has text has it
   * replaced; an empty one gets it between spaces; a cell the row lacks
   * is added to it, with empty ones before it if need be.
   */
  private change(place: Place, text: string): ChangeSpec | null {
    const start = this.start;
    const cell = this.cell(place);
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
    const row = this.row(place.row);
    if (row === undefined || text === "") return null;
    return {
      from: start + row.end,
      insert:
        (row.closed ? "" : " |") +
        "  |".repeat(place.column - row.cells.length) +
        ` ${text} |`,
    };
  }

  /** The place of a drawn cell. */
  private placeOf(element: HTMLTableCellElement): Place {
    const tr = element.parentElement as HTMLTableRowElement;
    return {
      row: tr.parentElement?.tagName === "THEAD" ? -1 : tr.sectionRowIndex,
      column: element.cellIndex,
    };
  }

  /** The drawn cell of this table at a point on the screen, if any. */
  private cellAt(x: number, y: number): HTMLTableCellElement | null {
    const element = document
      .elementFromPoint(x, y)
      ?.closest<HTMLTableCellElement>("th, td");
    return element !== null &&
      element !== undefined &&
      element.closest("table") === this.table
      ? element
      : null;
  }

  private click(event: MouseEvent): void {
    if (this.view.state.readOnly || event.button !== 0) return;
    const element = (event.target as Element).closest<HTMLTableCellElement>(
      "th, td",
    );
    if (element === null) return;
    const place = this.placeOf(element);
    // Shift+click selects from the cell being edited, or the selection's
    // first one, to this one.
    const from = this.range?.anchor ?? this.editing?.place;
    if (event.shiftKey && from !== undefined) {
      event.preventDefault();
      this.select({ anchor: from, head: place });
      this.dragFrom(from);
      return;
    }
    this.dragFrom(place);
    const content = element.firstElementChild as HTMLElement;
    // In the cell being edited the click puts the caret, as in any text.
    if (content === this.editing?.element) return;
    event.preventDefault();
    this.select(null);
    this.edit(place, { x: event.clientX, y: event.clientY });
  }

  /**
   * Follows the pointer as the button is held, from the cell at `anchor`:
   * once it goes into another cell, the cells between are selected.
   */
  private dragFrom(anchor: Place): void {
    const move = (event: MouseEvent) => {
      const element = this.cellAt(event.clientX, event.clientY);
      if (element === null) return;
      const head = this.placeOf(element);
      if (
        this.range === null &&
        head.row === anchor.row &&
        head.column === anchor.column
      ) {
        return;
      }
      event.preventDefault();
      this.select({ anchor, head });
    };
    const up = () => {
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  }

  /**
   * Selects the cells of a rectangle, or none. The cell being edited is
   * drawn again, and the table takes the keys.
   */
  private select(range: { anchor: Place; head: Place } | null): void {
    if (range !== null) {
      this.finish();
      this.range = range;
      if (document.activeElement !== this.table) {
        this.table.focus({ preventScroll: true });
      }
    } else {
      if (this.range === null) return;
      this.range = null;
    }
    this.drawSelection();
  }

  /** The rows and columns the selected cells span, kept to the table. */
  private bounds(): RangeBounds | null {
    return rangeBounds(this.range, this.model.rows.length, this.columns);
  }

  /** The places of the selected cells, row by row, as in the note. */
  private selectedPlaces(): Place[] {
    return placesIn(this.bounds());
  }

  /** Tints the selected cells and puts the frame around them. */
  private drawSelection(): void {
    const bounds = this.bounds();
    const rows = [
      this.table.tHead!.rows[0],
      ...Array.from(this.table.tBodies[0]!.rows),
    ];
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

    const frame = this.frame;
    frame.classList.toggle("cm-table-frame-cells", bounds !== null);
    frame.classList.toggle(
      "cm-table-frame-whole",
      bounds === null && this.whole,
    );
    // Placed from where the table and the cells are drawn, in the box the
    // table scrolls in, so it scrolls with them: `offsetTop` of a cell
    // counts the border of the table in WebKit, unlike other browsers.
    // Never past the table: the box would cut the frame off at the bottom
    // and could scroll for it on the right.
    const origin = this.dom.getBoundingClientRect();
    const table = this.table.getBoundingClientRect();
    let box = {
      left: table.left,
      top: table.top,
      right: table.right,
      bottom: table.bottom,
    };
    if (bounds !== null) {
      const first = this.cellElement({
        row: bounds.top,
        column: bounds.left,
      })?.parentElement;
      const last = this.cellElement({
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
          to.right + (bounds.right === this.columns - 1 ? 1 : 0),
          table.right,
        ),
        bottom: Math.min(
          to.bottom + (bounds.bottom === this.model.rows.length - 1 ? 1 : 0),
          table.bottom,
        ),
      };
    }
    frame.style.left = `${box.left - origin.left + this.dom.scrollLeft}px`;
    frame.style.top = `${box.top - origin.top + this.dom.scrollTop}px`;
    frame.style.width = `${box.right - box.left}px`;
    frame.style.height = `${box.bottom - box.top}px`;
  }

  /** The keys while cells are selected. */
  private rangeKey(event: KeyboardEvent): void {
    if (this.range === null || event.target !== this.table) return;
    if (event.isComposing) return;
    const { anchor, head } = this.range;
    const mod = event.ctrlKey || event.metaKey;
    const arrows: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const arrow = arrows[event.key];
    if (arrow !== undefined && !mod && !event.altKey) {
      const to = {
        row: Math.min(
          Math.max(head.row + arrow[0], -1),
          this.model.rows.length - 1,
        ),
        column: clamp(head.column + arrow[1], 0, this.columns - 1),
      };
      if (event.shiftKey) this.select({ anchor, head: to });
      else {
        this.select(null);
        this.edit(to, "end");
      }
    } else if (
      (event.key === "Delete" || event.key === "Backspace") &&
      !mod &&
      !event.altKey
    ) {
      this.deleteSelected();
    } else if (
      mod &&
      !event.altKey &&
      (event.code === "KeyC" || event.code === "KeyX")
    ) {
      void navigator.clipboard
        .writeText(this.selectedText())
        .catch(() => undefined);
      if (event.code === "KeyX") this.clearSelected();
    } else if (mod && !event.altKey && event.code === "KeyZ") {
      if (event.shiftKey) redo(this.view);
      else undo(this.view);
    } else if (mod && !event.altKey && event.code === "KeyY") {
      redo(this.view);
    } else if ((event.key === "Escape" || event.key === "Enter") && !mod) {
      this.select(null);
      this.edit(head, "end");
    } else if (event.key === "Tab" && !mod && !event.altKey) {
      this.select(null);
      this.tab(head, event.shiftKey ? -1 : 1);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  /**
   * Deletes the columns selected from the header to the last row, or the
   * rows selected from the first column to the last; other cells it
   * empties (`clearSelected`). The header
   * and the last column stay, as in the menu (`tableActions`).
   */
  private deleteSelected(): void {
    const bounds = this.bounds();
    if (bounds === null || this.view.state.readOnly) return;
    const size = { rows: this.model.rows.length, columns: this.columns };
    const actions = tableActions(bounds, size);
    const columns =
      bounds.top === -1 && bounds.bottom === size.rows - 1
        ? actions.columnDelete
        : false;
    const rows =
      bounds.left === 0 && bounds.right === size.columns - 1
        ? actions.rowDelete
        : false;
    const action = columns ? "columnDelete" : rows ? "rowDelete" : null;
    const changes =
      action === null
        ? null
        : tableChange(this.view.state, { from: this.start, ...bounds }, action);
    if (changes === null) {
      this.clearSelected();
      return;
    }
    this.select(null);
    this.view.dispatch({ changes, userEvent: "delete" });
  }

  /** Empties the selected cells, in one change. */
  private clearSelected(): void {
    if (this.view.state.readOnly) return;
    const changes = this.selectedPlaces().flatMap(
      (place) => this.change(place, "") ?? [],
    );
    if (changes.length > 0) {
      this.view.dispatch({ changes, userEvent: "delete" });
    }
  }

  /** The Markdown of the selected cells: tabs between, a line a row. */
  private selectedText(): string {
    const bounds = this.bounds();
    if (bounds === null) return "";
    const lines: string[] = [];
    for (let row = bounds.top; row <= bounds.bottom; row++) {
      const cells: string[] = [];
      for (let column = bounds.left; column <= bounds.right; column++) {
        cells.push(this.cell({ row, column })?.raw ?? "");
      }
      lines.push(cells.join("\t"));
    }
    return lines.join("\n");
  }

  private key(event: KeyboardEvent, view: EditorView): boolean {
    const editing = this.editing;
    if (editing === null || editing.view !== view) return false;
    if (event.isComposing) return false;
    const { place } = editing;
    const { main } = view.state.selection;
    const mod = event.ctrlKey || event.metaKey;
    const plain = !mod && !event.altKey && !event.shiftKey;
    // By the place of the key, not its letter, so that it works on any
    // keyboard layout.
    if (mod && !event.altKey && event.code === "KeyZ") {
      if (event.shiftKey) redo(this.view);
      else undo(this.view);
    } else if (mod && !event.altKey && event.code === "KeyY") {
      redo(this.view);
    } else if (event.key === "Tab" && !mod && !event.altKey) {
      this.tab(place, event.shiftKey ? -1 : 1);
    } else if (event.key === "Enter" && !mod && !event.altKey) {
      if (event.shiftKey) this.vertical(place, -1);
      else if (place.row === this.model.rows.length - 1) {
        this.addRow(place.column);
      } else this.vertical(place, 1);
    } else if (event.key === "Escape" && plain) {
      this.toSource(place);
    } else if (event.key === "ArrowUp" && plain && onEdgeLine(view, -1)) {
      this.vertical(place, -1);
    } else if (event.key === "ArrowDown" && plain && onEdgeLine(view, 1)) {
      this.vertical(place, 1);
    } else if (
      event.key === "ArrowLeft" &&
      plain &&
      main.empty &&
      main.head === 0
    ) {
      const to = this.step(place, -1);
      if (to !== null) this.edit(to, "end");
    } else if (
      event.key === "ArrowRight" &&
      plain &&
      main.empty &&
      main.head === view.state.doc.length
    ) {
      const to = this.step(place, 1);
      if (to !== null) this.edit(to, "start");
    } else return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  /** The cell after (1) or before (-1) another, row by row. */
  private step(place: Place, direction: 1 | -1): Place | null {
    return stepPlace(place, direction, this.model.rows.length, this.columns);
  }

  private tab(place: Place, direction: 1 | -1): void {
    const to = this.step(place, direction);
    if (to !== null) this.edit(to, "end");
    else if (direction === 1) this.addRow(0);
  }

  /** Goes to the cell above (-1) or below (1), or out of the table. */
  private vertical(place: Place, direction: 1 | -1): void {
    const row = place.row + direction;
    if (row < -1 || row >= this.model.rows.length) this.leave(direction);
    else this.edit({ row, column: place.column }, "end");
  }

  /** Adds an empty row after the last and edits its cell in `column`. */
  private addRow(column: number): void {
    const last = this.model.rows.at(-1) ?? this.model.header;
    this.view.dispatch({
      changes: {
        from: this.start + last.end,
        insert: "\n|" + "   |".repeat(this.columns),
      },
      userEvent: "input",
    });
    this.edit({ row: this.model.rows.length - 1, column }, "start");
  }

  /**
   * Puts the cursor on the line above (-1) or below (1) the table, a new
   * one if the table starts or ends the note.
   */
  private leave(direction: 1 | -1): void {
    const start = this.start;
    const end = start + this.model.length;
    const { doc } = this.view.state;
    this.finish();
    if (direction === -1) {
      this.view.dispatch(
        start === 0
          ? { changes: { from: 0, insert: "\n" }, selection: { anchor: 0 } }
          : { selection: { anchor: start - 1 } },
      );
    } else {
      this.view.dispatch(
        end >= doc.length
          ? {
              changes: { from: end, insert: "\n" },
              selection: { anchor: end + 1 },
            }
          : { selection: { anchor: end + 1 } },
      );
    }
    this.view.focus();
  }

  /** Puts the cursor at a cell in the Markdown, which shows the table so. */
  private toSource(place: Place): void {
    const cell = this.cell(place);
    const anchor = this.start + (cell?.from ?? this.row(place.row)!.end);
    this.finish();
    this.view.dispatch({ selection: { anchor }, scrollIntoView: true });
    this.view.focus();
  }
}

/** Marks a change the note made in the editor of a cell, as an undo. */
const fromNote = Annotation.define<boolean>();

/**
 * A row of a table is one line: a line break typed or pasted in a cell
 * becomes a space.
 */
const oneLine = EditorState.transactionFilter.of((tr) => {
  if (!tr.docChanged || tr.newDoc.lines === 1) return tr;
  const flat = (text: string) => text.replace(/\s*\n\s*/g, " ");
  const text = tr.newDoc.toString();
  const head = tr.newSelection.main.head;
  return {
    changes: { from: 0, to: tr.startState.doc.length, insert: flat(text) },
    selection: { anchor: flat(text.slice(0, head)).length },
    userEvent: tr.annotation(Transaction.userEvent),
  };
});

/**
 * The Markdown a cell being edited holds: on one line, a "|" in it kept
 * from closing the cell, without the spaces around it that the parser
 * would drop anyway, so that typing one is not undone.
 */
function cellText(text: string): string {
  return escapePipes(text.replace(/[\n\r\u00a0]/g, " ")).trim();
}

/** "|" not escaped already becomes "\|". */
function escapePipes(text: string): string {
  let result = "";
  let backslashes = 0;
  for (const char of text) {
    if (char === "|" && backslashes % 2 === 0) result += "\\";
    backslashes = char === "\\" ? backslashes + 1 : 0;
    result += char;
  }
  return result;
}
