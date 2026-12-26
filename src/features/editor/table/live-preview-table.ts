import { syntaxTree } from "@codemirror/language";
import { EditorState, Prec, StateField, type Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { noteSize } from "../editor-theme";
import { fadeBase, fadeStyles } from "./table-fade";
import { tableKey, wideTables } from "./wide-tables";
import { columnKeys, nowrapColumns } from "./nowrap-columns";
import {
  DrawnTable,
  drawnTableAt,
  drawnTables,
  selectedCell,
} from "./drawn-table";
import { TableModel, readTable } from "./table-model";
import { handleStyles, PAD_LEFT, PAD_RIGHT } from "./table-handles";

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
    // with room to spare beside it. It reaches into the margin of the note
    // by the room of the handles at the sides, so the table lines up with
    // the text, as in Obsidian.
    ".cm-table-scroll": {
      position: "relative",
      width: `calc(100% + ${PAD_LEFT + PAD_RIGHT}px)`,
      margin: `0 -${PAD_RIGHT}px 0 -${PAD_LEFT}px`,
      overflowX: "auto",
      overflowY: "hidden",
      // A pixel to spare below, taken back by the margin: a table of a
      // height in fractions of a pixel was given a box rounded down, which
      // cut off its bottom line.
      paddingBottom: "1px",
      marginBottom: "-1px",
      scrollbarWidth: "thin",
      ...fadeBase(),
    },
    ...fadeStyles(
      ".cm-table-scroll",
      ".cm-table-more-left",
      ".cm-table-more-right",
    ),
    // As wide as its text up to the width of the note, then the long cells
    // wrap between their words, never inside one: the editor breaks long
    // words anywhere, which squeezed a narrow column down to a letter or
    // two a line. So a column is never narrower than its longest word, and
    // a table of more such words than fit scrolls in its box.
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
      width: "fit-content",
      maxWidth: "100%",
      whiteSpace: "normal",
      overflowWrap: "normal",
      wordBreak: "normal",
    },
    // Stretched to the width of the note, less the room of the handles,
    // never narrower than its cells want: a wider one still scrolls.
    ".cm-table-wide .cm-table": { minWidth: "100%" },
    ...handleStyles,
    ".cm-table th, .cm-table td": {
      padding: "6px 12px",
      borderRight: "1px solid var(--cb-line)",
      borderBottom: "1px solid var(--cb-line)",
      textAlign: "left",
      verticalAlign: "top",
    },
    // A short cell keeps to one line (`SHORT_CELL`), and every cell of a
    // column kept so from the menu (`nowrapColumns`).
    ".cm-table-short, .cm-table-nowrap > .cm-table-cell": {
      whiteSpace: "nowrap",
    },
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
      fontVariantLigatures: "var(--cb-mono-ligatures)",
      fontSize: noteSize(13),
    },
    ".cm-table strong": { fontWeight: "600" },
    ".cm-table del": { color: "var(--cb-faint)" },
    // As `highlightTag` is drawn in the text, not the yellow of the page.
    ".cm-table mark": {
      color: "inherit",
      backgroundColor: "color-mix(in srgb, var(--cb-accent) 30%, transparent)",
    },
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
      fontVariantLigatures: "var(--cb-mono-ligatures)",
      fontSize: noteSize(13),
    },
  }),
];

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
  const nowrap = state.facet(nowrapColumns);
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
      const header = state.doc.lineAt(node.from).text;
      const key = tableKey(header);
      const widget = new TableWidget(
        state.sliceDoc(node.from, node.to),
        readTable(state, node),
        state.readOnly,
        selected(node.from, node.to),
        wide.all || wide.keys.includes(key),
        columnKeys(key, header).map((column) => nowrap.includes(column)),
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
  // Of several cursors, none is taken away.
  if (!main.empty || state.selection.ranges.length > 1) return false;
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
    /** Which of its columns keep to one line (`nowrapColumns`). */
    private readonly nowrap: readonly boolean[],
  ) {
    super();
  }

  eq(other: TableWidget): boolean {
    return (
      other.source === this.source &&
      other.readOnly === this.readOnly &&
      other.selected === this.selected &&
      other.wide === this.wide &&
      other.nowrap.join() === this.nowrap.join()
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const table = new DrawnTable(view, this.model);
    drawnTables.set(table.dom, table);
    table.setWide(this.wide);
    table.setNowrap(this.nowrap);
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
    table.setNowrap(this.nowrap);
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
