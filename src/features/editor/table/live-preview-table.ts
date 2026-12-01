import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { syntaxHighlighting, syntaxTree } from "@codemirror/language";
import { redo, standardKeymap, undo } from "@codemirror/commands";
import {
  Annotation,
  EditorState,
  Prec,
  StateField,
  Transaction,
  type ChangeSpec,
  type Extension,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  drawSelection,
  EditorView,
  keymap,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import {
  blockId,
  footnote,
  hashtag,
  noteComment,
  wikiLink,
} from "@carbon/core";
import { wikiLinkLabel } from "../links/wiki-link";
import { markdownHighlight, noteSize } from "../editor-theme";
import { codeLanguage } from "../code/code-languages";
import { livePreview } from "../live-preview/live-preview";
import { webLinkStyle } from "../links/web-link";
import { fadeBase, fadeStyles } from "./table-fade";
import {
  tableActions,
  tableChange,
  type SpanBounds,
  type TableSpan,
} from "./table-edit";
import { tableKey, wideTables } from "./wide-tables";

/**
 * A selected cell, of a whole table or of cells selected together. Over a
 * whole block the tint of selected text is too strong, so it is lighter
 * here, and the lines between the cells take it on: dark lines over the
 * tint would stand out as a grid. The frame of the accent marks the edge.
 */
const selectedCell = {
  backgroundImage:
    "linear-gradient(color-mix(in srgb, var(--cb-accent) 16%, transparent), color-mix(in srgb, var(--cb-accent) 16%, transparent))",
  borderColor: "color-mix(in srgb, var(--cb-accent) 30%, var(--cb-line))",
};

/** The drawn tables, and the lines of the ones shown as Markdown. */
const tables = StateField.define<DecorationSet>({
  create: decorate,
  update(decorations, transaction) {
    const changed =
      transaction.docChanged ||
      transaction.selection !== undefined ||
      // Reading mode turned on or off.
      transaction.reconfigured ||
      // Parsing a long note finishes in the background.
      syntaxTree(transaction.startState) !== syntaxTree(transaction.state);
    return changed ? decorate(transaction.state) : decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

/**
 * Whether `pos` is in a table drawn in live preview, or at its edge: a
 * cursor put there would show its Markdown. A click beside a table, in
 * the room of the note around it, lands there too.
 */
export function inDrawnTable(state: EditorState, pos: number): boolean {
  let found = false;
  state.field(tables, false)?.between(pos, pos, (from, to) => {
    // A raw table has only its lines marked, each at one point.
    if (from < to) {
      found = true;
      return false;
    }
  });
  return found;
}

/**
 * Live preview of tables: a table is drawn as a table, and its cells are
 * edited where they are (`DrawnTable`): a click on a cell edits its
 * Markdown in it, in live preview as the rest of the note. While the
 * cursor of the note is in a table, as after Escape in a cell, the table
 * shows its Markdown instead, in a monospace font so the columns can be
 * lined up by hand.
 *
 * Only tables at the top level of the note are drawn; one inside a quote or
 * a list item stays as text.
 *
 * A drawn table replaces several lines at once, which CodeMirror only
 * allows from a state field, not from a view plugin like the rest of the
 * live preview. A field cannot see whether the editor has the focus, so a
 * table stays raw while the cursor is in it even when the focus is not.
 * In reading mode a table is always drawn and a click leaves it drawn.
 */
export const tablePreview = [
  tables,
  // The up and down keys would step over a drawn table as over one tall
  // line. These go into its first or last row instead, so a table can be
  // reached, and so edited, without the mouse.
  Prec.high(
    keymap.of([
      { key: "ArrowDown", run: (view) => enterTable(view, 1) },
      { key: "ArrowUp", run: (view) => enterTable(view, -1) },
    ]),
  ),
  EditorView.baseTheme({
    // A table wider than the note scrolls sideways in its box, the side
    // with more of it fading out (`fadeStyles`). The box is as wide as the
    // note, not as the table: WebKitGTK took a table as a little narrower
    // than it is drawn, and a box as wide as that cut off its right edge,
    // with room to spare beside it.
    ".cm-table-scroll": {
      position: "relative",
      width: "100%",
      overflowX: "auto",
      overflowY: "hidden",
      scrollbarWidth: "thin",
      ...fadeBase(),
    },
    ...fadeStyles(
      ".cm-table-scroll",
      ".cm-table-more-left",
      ".cm-table-more-right",
    ),
    // As wide as its text; a long cell wraps between its words, never
    // inside one: the editor breaks long words anywhere, which squeezed a
    // narrow column down to a letter or two a line. A short cell keeps
    // to one line.
    // A box with rounded corners, as a code block, lines between the
    // columns and the rows. The borders are kept apart, not collapsed:
    // collapsed, a table cannot have rounded corners.
    ".cm-table": {
      borderCollapse: "separate",
      borderSpacing: "0",
      border: "1px solid var(--cb-line)",
      borderRadius: "6px",
      fontSize: noteSize(14),
      cursor: "text",
      // As wide as its cells want, not squeezed to the note: a wider one
      // scrolls in its box.
      width: "max-content",
      whiteSpace: "normal",
      overflowWrap: "normal",
      wordBreak: "normal",
    },
    // Stretched to the width of the note, never narrower than its cells
    // want: a wider one still scrolls.
    ".cm-table-wide .cm-table": { minWidth: "100%" },
    ".cm-table th, .cm-table td": {
      padding: "6px 12px",
      borderRight: "1px solid var(--cb-line)",
      borderBottom: "1px solid var(--cb-line)",
      textAlign: "left",
      verticalAlign: "top",
    },
    // A cell grows with its text up to about 400 pixels, then wraps it.
    ".cm-table-cell": { maxWidth: "28em" },
    ".cm-table tr > :last-child": { borderRight: "none" },
    ".cm-table tbody tr:last-child > *": { borderBottom: "none" },
    // A table of only a header: the line below it is the box itself.
    ".cm-table:not(:has(tbody tr)) th": { borderBottom: "none" },
    ".cm-table th": {
      fontSize: noteSize(12),
      fontWeight: "600",
      color: "var(--cb-faint)",
      backgroundColor: "var(--cb-code)",
    },
    // The header keeps inside the rounded corners of the box.
    ".cm-table th:first-child": { borderTopLeftRadius: "5px" },
    ".cm-table th:last-child": { borderTopRightRadius: "5px" },
    ".cm-table code": {
      padding: "1px 5px",
      border: "1px solid var(--cb-line)",
      borderRadius: "4px",
      backgroundColor: "var(--cb-code)",
      fontFamily: "var(--cb-mono-font)",
      fontSize: noteSize(13),
    },
    ".cm-table strong": { fontWeight: "600" },
    ".cm-table del": { color: "var(--cb-faint)" },
    ".cm-table .cm-table-link": { color: "var(--cb-link)" },
    // The selection of the page would tint each cell apart, the gaps
    // between them dark, and the empty box beside the table: none of it.
    // A selection over the whole table tints the table as one, within its
    // rounded box. The editor of a cell keeps the selection in it.
    ".cm-content .cm-table-scroll::selection, .cm-content .cm-table-scroll ::selection":
      { backgroundColor: "transparent !important" },
    ".cm-content .cm-table-scroll .cm-table-cell-editor .cm-content ::selection":
      { backgroundColor: "var(--cb-selection) !important" },
    // Shown while the selection is: with the focus, or held for the menu.
    "&.cm-focused .cm-table-selected .cm-table :is(th, td), &.cb-holding-selection .cm-table-selected .cm-table :is(th, td)":
      selectedCell,
    ".cm-table tbody tr:last-child > :first-child, .cm-table:not(:has(tbody tr)) th:first-child":
      { borderBottomLeftRadius: "5px" },
    ".cm-table tbody tr:last-child > :last-child, .cm-table:not(:has(tbody tr)) th:last-child":
      { borderBottomRightRadius: "5px" },
    // Cells selected together (`DrawnTable.select`): tinted as a whole
    // table is, in a thick frame of the accent over the lines around them.
    // A whole table selected has the frame around it, while it shows.
    ".cm-table .cm-table-cell-selected": selectedCell,
    ".cm-table:focus": { outline: "none" },
    ".cm-table-frame": {
      position: "absolute",
      display: "none",
      boxSizing: "border-box",
      border: "2px solid var(--cb-accent)",
      borderRadius: "4px",
      pointerEvents: "none",
    },
    ".cm-table-frame.cm-table-frame-cells": { display: "block" },
    ".cm-table-frame.cm-table-frame-whole": { borderRadius: "6px" },
    "&.cm-focused .cm-table-selected .cm-table-frame-whole, &.cb-holding-selection .cm-table-selected .cm-table-frame-whole":
      { display: "block" },
    // The cell being edited: a thin line of the accent inside it.
    ".cm-table .cm-table-editing": {
      boxShadow: "inset 0 0 0 1px var(--cb-accent)",
    },
    // The editor of a cell (`DrawnTable.edit`) sits in the note's: the
    // rules of the note's editor for its column reach it too, and these
    // undo them. It wraps as a drawn cell does, between words only.
    ".cm-table-cell-editor.cm-focused": { outline: "none" },
    ".cm-table-cell-editor .cm-content": {
      maxWidth: "none",
      margin: "0",
      padding: "0",
    },
    ".cm-table-cell-editor .cm-content.cm-lineWrapping": {
      overflowWrap: "normal",
      wordBreak: "normal",
    },
    ".cm-table-cell-editor .cm-line": { padding: "0" },
    ".cm-line.cm-table-source": {
      fontFamily: "var(--cb-mono-font)",
      fontSize: noteSize(13),
    },
  }),
];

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

/** Formatted text inside a cell: plain text, or an element around more. */
type Inline = string | { tag: string; children: Inline[] };

/** One cell; its places are counted from the start of the table. */
interface Cell {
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

interface Row {
  cells: Cell[];
  /** Where the row ends, counted from the start of the table. */
  end: number;
  /** Whether the row ends with a "|". */
  closed: boolean;
}

type Align = "left" | "center" | "right" | null;

interface TableModel {
  header: Row;
  rows: Row[];
  /** One entry per column of the delimiter row. */
  align: Align[];
  /** How long the Markdown of the table is. */
  length: number;
}

const sourceLine = Decoration.line({ class: "cm-table-source" });

function decorate(state: EditorState): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  // Nothing is edited in reading mode, wherever the cursor was left. A
  // selection that only goes over a table, or ends at its edge, as one
  // dragged across it, leaves it drawn; one that ends inside it does not.
  const editing = (from: number, to: number) =>
    !state.readOnly &&
    state.selection.ranges.some((range) =>
      range.empty
        ? from <= range.head && range.head <= to
        : (from < range.anchor && range.anchor < to) ||
          (from < range.head && range.head < to),
    );
  const wide = state.facet(wideTables);
  // A selection over the whole of a table, which it shows as selected.
  const selected = (from: number, to: number) =>
    state.selection.ranges.some(
      (range) => !range.empty && range.from <= from && range.to >= to,
    );

  // Tables are blocks: only the top level is walked, not the whole tree.
  const top = syntaxTree(state).topNode;
  for (let node = top.firstChild; node !== null; node = node.nextSibling) {
    if (node.name !== "Table") continue;
    if (editing(node.from, node.to)) {
      for (let pos = node.from; pos <= node.to;) {
        const line = state.doc.lineAt(pos);
        ranges.push(sourceLine.range(line.from));
        pos = line.to + 1;
      }
    } else {
      const widget = new TableWidget(
        state.sliceDoc(node.from, node.to),
        readTable(state, node),
        state.readOnly,
        selected(node.from, node.to),
        wide.all ||
          wide.keys.includes(tableKey(state.doc.lineAt(node.from).text)),
      );
      ranges.push(
        Decoration.replace({ widget, block: true }).range(node.from, node.to),
      );
    }
  }
  return Decoration.set(ranges, true);
}

/**
 * If a top-level table starts on the line below the cursor (`direction` 1)
 * or ends on the line above it (-1), moves the cursor to that line.
 */
function enterTable(view: EditorView, direction: 1 | -1): boolean {
  const { state } = view;
  const { main } = state.selection;
  if (!main.empty) return false;
  const line = state.doc.lineAt(main.head);
  const target = direction === 1 ? line.to + 1 : line.from - 1;
  if (target < 0 || target > state.doc.length) return false;

  let node: SyntaxNode | null = syntaxTree(state).resolveInner(
    target,
    direction,
  );
  while (node !== null && node.name !== "Table") node = node.parent;
  const isEdge =
    node !== null &&
    node.parent?.parent === null &&
    (direction === 1 ? node.from === target : node.to === target);
  if (!isEdge) return false;

  const drawn = drawnTableAt(view, node!.from);
  if (drawn !== null) {
    drawn.enter(direction);
    return true;
  }
  view.dispatch({
    selection: { anchor: state.doc.lineAt(target).from },
    scrollIntoView: true,
  });
  return true;
}

class TableWidget extends WidgetType {
  constructor(
    /** The Markdown of the table: two tables with equal source are equal. */
    private readonly source: string,
    private readonly model: TableModel,
    private readonly readOnly: boolean,
    /** Whether a selection goes over the whole table. */
    private readonly selected: boolean,
    /** Whether it takes the whole width of the note (`wideTables`). */
    private readonly wide: boolean,
  ) {
    super();
  }

  eq(other: TableWidget): boolean {
    return (
      other.source === this.source &&
      other.readOnly === this.readOnly &&
      other.selected === this.selected &&
      other.wide === this.wide
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const table = new DrawnTable(view, this.model);
    drawnTables.set(table.dom, table);
    table.setWide(this.wide);
    table.setSelected(this.selected);
    return table.dom;
  }

  /**
   * The table changed, as when a cell is typed in: it is drawn again in
   * place, not anew, so the cell being edited keeps the focus and caret.
   */
  updateDOM(dom: HTMLElement): boolean {
    const table = drawnTables.get(dom);
    if (table === undefined) return false;
    table.update(this.model);
    table.setWide(this.wide);
    table.setSelected(this.selected);
    return true;
  }

  destroy(dom: HTMLElement): void {
    drawnTables.get(dom)?.destroy();
    drawnTables.delete(dom);
  }

  ignoreEvent(): boolean {
    return true;
  }
}

const drawnTables = new WeakMap<HTMLElement, DrawnTable>();

/** The drawn table that starts at `pos`, if there is one. */
function drawnTableAt(view: EditorView, pos: number): DrawnTable | null {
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

/** A cell: its row, -1 for the header, and its column. */
interface Place {
  row: number;
  column: number;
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
class DrawnTable {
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
  private bounds(): {
    top: number;
    bottom: number;
    left: number;
    right: number;
  } | null {
    if (this.range === null) return null;
    const { anchor, head } = this.range;
    const last = this.model.rows.length - 1;
    const clampRow = (row: number) => Math.min(Math.max(row, -1), last);
    const clampColumn = (column: number) =>
      Math.min(Math.max(column, 0), this.columns - 1);
    return {
      top: clampRow(Math.min(anchor.row, head.row)),
      bottom: clampRow(Math.max(anchor.row, head.row)),
      left: clampColumn(Math.min(anchor.column, head.column)),
      right: clampColumn(Math.max(anchor.column, head.column)),
    };
  }

  /** The places of the selected cells, row by row, as in the note. */
  private selectedPlaces(): Place[] {
    const bounds = this.bounds();
    if (bounds === null) return [];
    const places: Place[] = [];
    for (let row = bounds.top; row <= bounds.bottom; row++) {
      for (let column = bounds.left; column <= bounds.right; column++) {
        places.push({ row, column });
      }
    }
    return places;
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
        column: Math.min(Math.max(head.column + arrow[1], 0), this.columns - 1),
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
    let { row, column } = place;
    column += direction;
    if (column >= this.columns) [row, column] = [row + 1, 0];
    if (column < 0) [row, column] = [row - 1, this.columns - 1];
    if (row < -1 || row >= this.model.rows.length) return null;
    return { row, column };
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

/**
 * Whether the caret of the editor of a cell is on its first (-1) or last
 * (1) line as shown, from where the up or down key leaves it.
 */
function onEdgeLine(view: EditorView, direction: 1 | -1): boolean {
  const { main } = view.state.selection;
  const caret = view.coordsAtPos(main.head, main.assoc < 0 ? -1 : 1);
  const edge = view.coordsAtPos(direction === -1 ? 0 : view.state.doc.length);
  if (caret === null || edge === null) return true;
  const half = (caret.bottom - caret.top) / 2;
  return direction === -1
    ? caret.top - edge.top < half
    : edge.bottom - caret.bottom < half;
}

function appendInline(parent: HTMLElement, content: Inline[]): void {
  for (const part of content) {
    if (typeof part === "string") {
      parent.append(part);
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

function readTable(state: EditorState, table: SyntaxNode): TableModel {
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
  InlineCode: "code",
  Link: "a",
};

/** Syntax that is not shown: the marks, and the address of a link. */
const HIDDEN = new Set([
  "EmphasisMark",
  "StrikethroughMark",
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
    // "\|" is how a cell holds a "|": the backslash is not shown.
    else if (child.name === "Escape") text(child.from + 1, child.to);
    else if (!HIDDEN.has(child.name)) text(child.from, child.to);
    pos = child.to;
  }
  text(pos, node.to);
  return content;
}
