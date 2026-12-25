import { readFrontmatter } from "@carbon-lattice/core";
import {
  EditorState,
  Prec,
  StateField,
  type Transaction,
  type TransactionSpec,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  ViewPlugin,
  type DecorationSet,
} from "@codemirror/view";
import { frontmatterEnd, textStart } from "./frontmatter-range";
import { OpenRequest, openRequest, stopAdding } from "./frontmatter-state";
import { crossesBlock, keptOut, yamlLines } from "./frontmatter-source";
import { frontmatterTheme } from "./frontmatter-theme";
import { FrontmatterWidget } from "./frontmatter-widget";

interface FieldValue {
  decorations: DecorationSet;
  request: OpenRequest | null;
  /** Grows with each request: a widget with an older one is not equal. */
  requestId: number;
  /**
   * Whether a note without properties shows the block for its first one:
   * nothing is written until a key is typed.
   */
  adding: boolean;
}

/**
 * Live preview of the frontmatter, and its properties editor (C-408):
 * drawn as a compact block of keys and values, tags as "#tag", except
 * while the cursor is in it, when it shows its YAML in a monospace font,
 * without Markdown styles. YAML that does not parse stays as text, so
 * the mistake can be seen.
 *
 * In the block a click on a value types a new one (a list as parts apart
 * by commas), a box ticks true or false, a click on a key renames it,
 * and × removes it; "Add property" adds one, "Edit YAML" opens the text.
 * Each change rewrites the YAML through the core (`editFrontmatter`), so
 * it is undone as one step. In reading mode the block is only shown.
 *
 * The block is apart from the text: the cursor at the very start of the
 * note goes to the start of the text, a selection made from the text
 * stops at it, and Ctrl+A selects the text only. Up from the first line
 * or "Edit YAML" opens the YAML. Like a drawn table, the block replaces
 * lines, so it comes from a state field and does not know whether the
 * editor has the focus.
 *
 * A note without properties has no block (`frontmatterEnd`); "Add
 * property" draws one for the first, and writes nothing until a key is
 * typed. As in Obsidian, "---" typed as the first line of a note
 * without properties opens that block too, in place of the dashes.
 */
const previewField = StateField.define<FieldValue>({
  create: (state) => ({
    decorations: decorate(state, null, 0, false),
    request: null,
    requestId: 0,
    adding: false,
  }),
  update(value, transaction) {
    let { request, requestId, adding } = value;
    for (const effect of transaction.effects) {
      if (effect.is(openRequest)) {
        request = effect.value;
        requestId++;
        if (request.kind === "add") adding = true;
      } else if (effect.is(stopAdding)) {
        adding = false;
      }
    }
    // The first key is written: the block is the frontmatter's now.
    if (adding && frontmatterEnd(transaction.state) !== null) adding = false;
    const changed =
      requestId !== value.requestId ||
      adding !== value.adding ||
      transaction.docChanged ||
      transaction.selection !== undefined ||
      // Reading mode turned on or off.
      transaction.reconfigured;
    if (!changed) return value;
    return {
      decorations: decorate(transaction.state, request, requestId, adding),
      request,
      requestId,
      adding,
    };
  },
  provide: (field) =>
    EditorView.decorations.from(field, (value) => value.decorations),
});

export const frontmatterPreview = [
  previewField,
  EditorState.transactionFilter.of((transaction) => {
    // Typing and deleting stay on their side of the block: dropped whole.
    if (crossesBlock(transaction)) return [];
    const opened = dashesTyped(transaction);
    if (opened !== null) return [transaction, opened];
    const moved = keptOut(transaction.state, transaction.newSelection);
    return moved === null
      ? transaction
      : [transaction, { selection: moved, sequential: true }];
  }),
  // A note opens with the cursor at its start, before the block.
  ViewPlugin.define((view) => {
    queueMicrotask(() => {
      if (!view.dom.isConnected) return;
      const moved = keptOut(view.state, view.state.selection);
      if (moved !== null) view.dispatch({ selection: moved });
    });
    return {};
  }),
  // The up and down keys would step over the block as over one line.
  Prec.high(
    keymap.of([
      { key: "ArrowDown", run: (view) => enter(view, 1) },
      { key: "ArrowUp", run: (view) => enter(view, -1) },
      { key: "Mod-a", run: selectText },
    ]),
  ),
  frontmatterTheme,
];

/**
 * Ctrl+A: the text of the note, not its properties; in the YAML being
 * edited, the YAML. `false` where the whole note is to be selected: in
 * source mode, or in a note without properties.
 */
export function selectText(view: EditorView): boolean {
  const { state } = view;
  // Source mode shows the file as it is: all of it is selected.
  if (state.field(previewField, false) === undefined) return false;
  const end = frontmatterEnd(state);
  if (end === null || end >= state.doc.length) return false;
  const { head } = state.selection.main;
  if (head > 0 && head <= end) {
    const closing = state.doc.lineAt(end).number;
    const from = state.doc.line(2).from;
    const to = state.doc.line(closing - 1).to;
    view.dispatch({ selection: { anchor: from, head: Math.max(from, to) } });
  } else {
    view.dispatch({
      selection: { anchor: textStart(state, end), head: state.doc.length },
    });
  }
  return true;
}

/**
 * Opens a field to add a property. A note without properties shows the
 * block for it, and gets its frontmatter only once a key is typed. Does
 * nothing while its YAML does not parse.
 */
export function addProperty(view: EditorView): void {
  const { state } = view;
  const end = frontmatterEnd(state);
  if (end !== null && readFrontmatter(state.sliceDoc(0, end)) === null) return;
  const { head } = state.selection.main;
  view.dispatch({
    // Out of the YAML, if the cursor is in it, so the block is drawn.
    selection:
      end !== null && head > 0 && head <= end
        ? { anchor: textStart(state, end) }
        : undefined,
    effects: openRequest.of({ kind: "add" }),
    scrollIntoView: true,
  });
}

/**
 * "---" just typed as the whole first line of a note without properties:
 * the dashes go, and the block opens for a first property, as in
 * Obsidian. `null` for any other change.
 */
function dashesTyped(transaction: Transaction): TransactionSpec | null {
  if (!transaction.docChanged || !transaction.isUserEvent("input.type")) {
    return null;
  }
  const { state, startState } = transaction;
  if (state.readOnly) return null;
  const first = state.doc.line(1);
  if (!/^---[ \t]*$/.test(first.text)) return null;
  if (/^---[ \t]*$/.test(startState.doc.line(1).text)) return null;
  if (frontmatterEnd(state) !== null) return null;
  // The text below, if any, moves up to where the dashes were.
  const to = state.doc.lines > 1 ? first.to + 1 : first.to;
  return {
    changes: { from: 0, to },
    selection: { anchor: 0 },
    effects: openRequest.of({ kind: "add" }),
    sequential: true,
  };
}

/** The last YAML read: the cursor moves far more often than it changes. */
let cache: { source: string; read: ReturnType<typeof readFrontmatter> } = {
  source: "",
  read: null,
};

function decorate(
  state: EditorState,
  request: OpenRequest | null,
  requestId: number,
  adding: boolean,
): DecorationSet {
  const end = frontmatterEnd(state);
  if (end === null) {
    if (!adding || state.readOnly) return Decoration.none;
    const widget = new FrontmatterWidget({
      source: "",
      entries: [],
      editable: true,
      request: { kind: "add" },
      requestId,
    });
    return Decoration.set(
      Decoration.widget({ widget, block: true, side: -1 }).range(0),
    );
  }
  // The block stands for the blank line below the YAML too.
  const blockEnd = Math.max(end, textStart(state, end) - 1);
  const editing = state.selection.ranges.some(
    (range) => range.to > 0 && range.from <= end,
  );
  const source = state.sliceDoc(0, end);
  if (cache.source !== source)
    cache = { source, read: readFrontmatter(source) };

  if (editing || cache.read === null) {
    return Decoration.set(yamlLines(state, end, true), true);
  }
  const widget = new FrontmatterWidget({
    source,
    entries: cache.read.entries,
    editable: !state.readOnly,
    request,
    requestId,
  });
  return Decoration.set(
    Decoration.replace({ widget, block: true }).range(0, blockEnd),
  );
}

/**
 * Down from the very start of the note, or up from the line below the
 * block, moves the cursor into its YAML: on its first key, or on its last
 * line, the closing "---".
 */
function enter(view: EditorView, direction: 1 | -1): boolean {
  const { state } = view;
  const { main } = state.selection;
  const end = frontmatterEnd(state);
  if (end === null || !main.empty) return false;
  // Of several cursors, none is taken away.
  if (state.selection.ranges.length > 1) return false;
  const closing = state.doc.lineAt(end);
  let target: number;
  if (direction === 1 && main.head === 0) {
    target = state.doc.line(Math.min(2, closing.number)).from;
  } else if (
    direction === -1 &&
    end < state.doc.length &&
    state.doc.lineAt(main.head).number ===
      state.doc.lineAt(textStart(state, end)).number
  ) {
    // The last line of the YAML, its closing "---", in the same column.
    const column = main.head - state.doc.lineAt(main.head).from;
    target = closing.from + Math.min(column, closing.length);
  } else {
    return false;
  }
  view.dispatch({ selection: { anchor: target }, scrollIntoView: true });
  return true;
}
