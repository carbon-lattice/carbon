import {
  editFrontmatter,
  propertyValue,
  readFrontmatter,
  type FrontmatterEntry,
  type PropertyEdit,
} from "@carbon/core";
import {
  EditorSelection,
  EditorState,
  Facet,
  Prec,
  type Range,
  type Transaction,
  StateEffect,
  StateField,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  keymap,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import { t } from "../../i18n/i18n";
import { noteSize } from "../editor-theme";
import { frontmatterEnd, textStart } from "./frontmatter-range";
import { highlightYamlLine, type YamlToken } from "./yaml-highlight";

/** A field of the block to open for typing once it is drawn anew. */
type OpenRequest = { kind: "add" } | { kind: "value"; key: string };

const openRequest = StateEffect.define<OpenRequest>();
/** The field for a first property, opened in a note without any, closed. */
const stopAdding = StateEffect.define<null>();

/**
 * Whether the block of properties is shown (`propertiesPreference`). When
 * not, the whole frontmatter is hidden in live preview and reading mode,
 * and the cursor kept out of it, so typing never lands in the YAML.
 */
export const propertiesShown = Facet.define<boolean, boolean>({
  combine: (values) => values.at(-1) ?? true,
});

function hidden(state: EditorState): boolean {
  return !state.facet(propertiesShown);
}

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

const frontmatterTheme = EditorView.baseTheme({
  ".cm-frontmatter": {
    display: "grid",
    gridTemplateColumns: "minmax(5.5em, max-content) 1fr auto",
    columnGap: "16px",
    rowGap: "2px",
    // A part of the note of its own, as the inline title above it: the
    // line below runs across the whole column, past the padding of the
    // text, and the space around it is the title's.
    margin: "0 calc(-1 * var(--cb-note-pad)) 24px",
    padding: "0 var(--cb-note-pad) 24px",
    borderBottom: "1px solid var(--cb-line)",
    fontFamily: "var(--font-sans)",
    fontSize: noteSize(13),
    lineHeight: "1.5",
    cursor: "text",
  },
  ".cm-frontmatter-row": { display: "contents" },
  ".cm-frontmatter-key, .cm-frontmatter-value": {
    minWidth: "0",
    padding: "2px 4px",
    margin: "0 -4px",
    borderRadius: "4px",
    overflowWrap: "anywhere",
  },
  ".cm-frontmatter-key": { color: "var(--cb-faint)" },
  ".cm-frontmatter-value": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "4px 6px",
    color: "var(--cb-muted)",
  },
  ".cm-frontmatter-editable": { cursor: "pointer" },
  ".cm-frontmatter-editable:hover": {
    backgroundColor: "var(--cb-raise)",
  },
  ".cm-frontmatter-empty": { color: "var(--cb-faint)" },
  ".cm-frontmatter-chip": {
    padding: "0 7px",
    border: "1px solid var(--cb-line-strong)",
    borderRadius: "999px",
    fontSize: noteSize(12),
  },
  ".cm-frontmatter-tag": { color: "var(--cb-link)" },
  ".cm-frontmatter-input": {
    width: "100%",
    minWidth: "0",
    padding: "0 4px",
    margin: "0 -4px",
    border: "1px solid var(--cb-line-strong)",
    borderRadius: "4px",
    backgroundColor: "var(--cb-bg)",
    color: "var(--cb-fg)",
    font: "inherit",
    outline: "none",
  },
  ".cm-frontmatter-check": {
    margin: "0",
    accentColor: "var(--cb-accent)",
    cursor: "pointer",
  },
  ".cm-frontmatter-remove": {
    alignSelf: "center",
    width: "20px",
    height: "20px",
    padding: "0",
    border: "none",
    borderRadius: "4px",
    background: "none",
    color: "var(--cb-faint)",
    cursor: "pointer",
    opacity: "0",
  },
  ".cm-frontmatter-row:hover .cm-frontmatter-remove, .cm-frontmatter-remove:focus-visible":
    { opacity: "1" },
  ".cm-frontmatter-remove:hover": {
    backgroundColor: "var(--cb-raise)",
    color: "var(--cb-fg)",
  },
  ".cm-frontmatter-actions": {
    gridColumn: "1 / -1",
    display: "flex",
    gap: "8px",
    paddingTop: "12px",
  },
  // Quiet buttons with an icon, framed so they read as buttons.
  ".cm-frontmatter-action": {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "26px",
    padding: "0 10px 0 8px",
    border: "1px solid var(--cb-line)",
    borderRadius: "6px",
    background: "none",
    color: "var(--cb-muted)",
    font: "inherit",
    cursor: "pointer",
    transition: "background-color 100ms, color 100ms, border-color 100ms",
  },
  ".cm-frontmatter-action:hover": {
    backgroundColor: "var(--cb-raise)",
    borderColor: "var(--cb-line-strong)",
    color: "var(--cb-fg)",
  },
  ".cm-frontmatter-action svg": {
    width: "14px",
    height: "14px",
    flexShrink: "0",
  },
  // The YAML while it is edited: none of the Markdown styles the editor
  // gives it, such as a heading for a line above "---".
  ".cm-line.cm-frontmatter-source": {
    fontFamily: "var(--cb-mono-font)",
    fontSize: noteSize(13),
    color: "var(--cb-muted)",
  },
  ".cm-line.cm-frontmatter-source *": {
    font: "inherit",
    color: "inherit",
    textDecoration: "none",
  },
  // Colored as a code block is: greys and the link color. Keys stand out,
  // the marks between them are quiet, values are in the link color.
  ".cm-line.cm-frontmatter-source .cm-yaml-key": { color: "var(--cb-fg)" },
  ".cm-line.cm-frontmatter-source .cm-yaml-fence, .cm-line.cm-frontmatter-source .cm-yaml-punct, .cm-line.cm-frontmatter-source .cm-yaml-comment":
    { color: "var(--cb-faint)" },
  ".cm-line.cm-frontmatter-source .cm-yaml-string, .cm-line.cm-frontmatter-source .cm-yaml-atom, .cm-line.cm-frontmatter-source .cm-yaml-link":
    { color: "var(--cb-link)" },
  ".cm-line.cm-frontmatter-source .cm-yaml-link": {
    textDecoration: "underline",
    textDecorationColor: "color-mix(in srgb, var(--cb-link) 40%, transparent)",
    textUnderlineOffset: "2px",
  },
  // The closing "---", and the line below it as below the block.
  ".cm-line.cm-frontmatter-end": {
    margin: "0 calc(-1 * var(--cb-note-pad))",
    padding: "0 var(--cb-note-pad) 24px",
    borderBottom: "1px solid var(--cb-line)",
  },
  ".cm-line.cm-frontmatter-after": { paddingTop: "24px" },
  ".cm-line.cm-frontmatter-gap": { height: "0", overflow: "hidden" },
});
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
 * typed. With the properties hidden (`propertiesShown`) the whole
 * frontmatter is taken out of the note as shown, and the cursor kept out
 * of it.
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
  // A hidden frontmatter is stepped over as one thing.
  EditorView.atomicRanges.of((view) =>
    hidden(view.state)
      ? view.state.field(previewField).decorations
      : Decoration.none,
  ),
  EditorState.transactionFilter.of((transaction) => {
    // Typing and deleting stay on their side of the block: dropped whole.
    if (crossesBlock(transaction)) return [];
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
 * Source mode: the YAML in a quiet monospace font, as in live preview
 * while it is edited, and a line below it, so the properties stand apart
 * from the text as the block does. Never hidden: source mode shows the
 * file as it is.
 */
export const frontmatterSource = [
  StateField.define<DecorationSet>({
    create: (state) => sourceDecorations(state),
    update: (value, transaction) =>
      transaction.docChanged ? sourceDecorations(transaction.state) : value,
    provide: (field) => EditorView.decorations.from(field),
  }),
  // Its own, not only through live preview: a note opened in source mode
  // after a start had no styles for these lines.
  frontmatterTheme,
];

/**
 * The selection kept out of the block: the cursor at the very start of
 * the note, or anywhere in a hidden frontmatter, goes to the start of the
 * text, and a selection made from the text stops there. `null` if it is
 * already out, or if the note has no line below its frontmatter.
 */
function keptOut(
  state: EditorState,
  selection: EditorSelection,
): EditorSelection | null {
  const end = frontmatterEnd(state);
  if (end === null || end >= state.doc.length) return null;
  const body = textStart(state, end);
  const hide = hidden(state);
  let moved = false;
  const ranges = selection.ranges.map((range) => {
    let next = range;
    if (range.empty) {
      // Shown, the cursor may be in the YAML being edited, not in the
      // blank line below it.
      if (
        hide
          ? range.head < body
          : range.head === 0 || (range.head > end && range.head < body)
      ) {
        next = EditorSelection.cursor(body);
      }
    } else if (range.anchor >= body && range.head < body) {
      next = EditorSelection.range(range.anchor, body);
    } else if (hide && range.to < body) {
      next = EditorSelection.cursor(body);
    } else if (hide && range.anchor < body) {
      next = EditorSelection.range(body, range.head);
    }
    if (next !== range) moved = true;
    return next;
  });
  return moved ? EditorSelection.create(ranges, selection.mainIndex) : null;
}

/**
 * Whether a typed or deleted change touches what lies between the
 * frontmatter and the text, its line break and the blank line below it:
 * Backspace at the start of the text, Delete at the end of the YAML, or a
 * selection over both typed over. It would join the text to the closing
 * "---" and break the block.
 */
function crossesBlock(transaction: Transaction): boolean {
  if (!transaction.docChanged) return false;
  if (
    !transaction.isUserEvent("input") &&
    !transaction.isUserEvent("delete") &&
    !transaction.isUserEvent("move")
  ) {
    return false;
  }
  const { startState } = transaction;
  const end = frontmatterEnd(startState);
  if (end === null || end >= startState.doc.length) return false;
  const body = textStart(startState, end);
  let crosses = false;
  transaction.changes.iterChangedRanges((fromA, toA) => {
    // All of the frontmatter, from the start, may go.
    if (fromA > 0 && fromA < body && toA > end) crosses = true;
  });
  return crosses;
}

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
  if (!hidden(state) && head > 0 && head <= end) {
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

function sourceDecorations(state: EditorState): DecorationSet {
  const end = frontmatterEnd(state);
  return end === null
    ? Decoration.none
    : Decoration.set(yamlLines(state, end, false), true);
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

const sourceLine = Decoration.line({ class: "cm-frontmatter-source" });
const endLine = Decoration.line({
  class: "cm-frontmatter-source cm-frontmatter-end",
});
const afterLine = Decoration.line({ class: "cm-frontmatter-after" });
/** The blank line below the YAML being edited, not shown. */
const gapLine = Decoration.line({ class: "cm-frontmatter-gap" });
/** Takes a hidden frontmatter out of the note as shown. */
const hiddenBlock = Decoration.replace({ block: true });

/** A mark for each kind of piece of YAML (`highlightYamlLine`). */
const yamlMarks = Object.fromEntries(
  (["fence", "key", "punct", "string", "atom", "link", "comment"] as const).map(
    (token) => [token, Decoration.mark({ class: `cm-yaml-${token}` })],
  ),
) as Record<YamlToken, Decoration>;

/**
 * The YAML lines as text: quiet, colored as code is, and a line below the
 * last.
 */
function yamlLines(state: EditorState, end: number, live: boolean) {
  const closing = state.doc.lineAt(end).number;
  const ranges: Range<Decoration>[] = [];
  for (let n = 1; n <= closing; n++) {
    const line = state.doc.line(n);
    ranges.push((n === closing ? endLine : sourceLine).range(line.from));
    for (const span of highlightYamlLine(line.text)) {
      ranges.push(
        yamlMarks[span.token].range(line.from + span.from, line.from + span.to),
      );
    }
  }
  if (closing < state.doc.lines) {
    const next = state.doc.line(closing + 1);
    const body = textStart(state, end);
    if (body > next.to) {
      // A blank line below: live preview hides it, as with the block;
      // source mode shows it, and it is the space below the YAML.
      if (live) {
        ranges.push(gapLine.range(next.from));
        ranges.push(afterLine.range(body));
      }
    } else {
      ranges.push(afterLine.range(next.from));
    }
  }
  return ranges;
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
    if (!adding || hidden(state) || state.readOnly) return Decoration.none;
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
  if (hidden(state)) return Decoration.set(hiddenBlock.range(0, blockEnd));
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

/** Makes `edit` in the frontmatter of the note; then opens `next`. */
function apply(view: EditorView, edit: PropertyEdit, next?: OpenRequest) {
  const { state } = view;
  const end = frontmatterEnd(state);
  const change = editFrontmatter(
    end === null ? "" : state.sliceDoc(0, end),
    edit,
  );
  if (change === null) return;
  let { to, insert } = change;
  if (end === null) {
    // A new frontmatter, and the blank line below it (`formatNote`).
    if (state.doc.length > 0) insert += "\n";
  } else if (change.from === 0 && to === end && insert === "") {
    // The last property gone, and the frontmatter with it: the line
    // break and the blank line below it too.
    to = textStart(state, end);
  }
  view.dispatch({
    changes: { from: change.from, to, insert },
    effects: next === undefined ? [] : openRequest.of(next),
    userEvent: "input",
  });
}

/** Puts the cursor in the YAML, on its first key or the empty line. */
function openSource(view: EditorView) {
  const { doc } = view.state;
  view.dispatch({
    selection: { anchor: doc.line(Math.min(2, doc.lines)).from },
  });
  view.focus();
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
  if (end === null || !main.empty || hidden(state)) return false;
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

interface WidgetModel {
  /** The YAML of the block. */
  source: string;
  entries: readonly FrontmatterEntry[];
  editable: boolean;
  request: OpenRequest | null;
  requestId: number;
}

class FrontmatterWidget extends WidgetType {
  constructor(private readonly model: WidgetModel) {
    super();
  }

  eq(other: FrontmatterWidget): boolean {
    const a = this.model;
    const b = other.model;
    return (
      a.source === b.source &&
      a.editable === b.editable &&
      a.requestId === b.requestId
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const { entries, editable, request } = this.model;
    const block = document.createElement("div");
    block.className = "cm-frontmatter";
    block.setAttribute("role", "group");
    block.setAttribute("aria-label", t("editor.frontmatter"));

    if (entries.length === 0 && !editable) {
      const empty = block.appendChild(document.createElement("div"));
      empty.className = "cm-frontmatter-empty";
      empty.textContent = t("editor.frontmatterEmpty");
    }
    for (const entry of entries) {
      const row = block.appendChild(document.createElement("div"));
      row.className = "cm-frontmatter-row";
      row.append(
        keyCell(view, entry, editable),
        valueCell(
          view,
          entry,
          editable,
          request?.kind === "value" && request.key === entry.key,
        ),
      );
      row.append(
        editable
          ? removeButton(view, entry.key)
          : document.createElement("span"),
      );
    }
    if (editable) block.append(actions(view, request?.kind === "add"));

    // A press on the block, not on one of its fields: into the YAML.
    block.addEventListener("mousedown", (event) => {
      if (event.target !== block) return;
      event.preventDefault();
      openSource(view);
    });
    return block;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

function keyCell(
  view: EditorView,
  { key }: FrontmatterEntry,
  editable: boolean,
): HTMLElement {
  const cell = document.createElement("div");
  cell.className = "cm-frontmatter-key";
  cell.textContent = key;
  if (!editable) return cell;
  cell.classList.add("cm-frontmatter-editable");
  cell.title = t("editor.renameProperty");
  cell.addEventListener("click", (event) => {
    if ((event.target as Element).closest("input") !== null) return;
    cell.replaceChildren(
      textInput({
        label: t("editor.propertyName"),
        initial: key,
        onCommit: (text) => {
          const to = text.trim();
          if (to !== "" && to !== key) {
            apply(view, { kind: "rename", from: key, to });
          }
        },
        onCancel: () => cell.replaceChildren(key),
      }),
    );
  });
  return cell;
}

function valueCell(
  view: EditorView,
  { key, value }: FrontmatterEntry,
  editable: boolean,
  open: boolean,
): HTMLElement {
  const cell = document.createElement("div");
  cell.className = "cm-frontmatter-value";
  if (editable && typeof value === "boolean") {
    const box = cell.appendChild(document.createElement("input"));
    box.type = "checkbox";
    box.className = "cm-frontmatter-check";
    box.checked = value;
    box.setAttribute("aria-label", key);
    box.addEventListener("change", () =>
      apply(view, { kind: "set", key, value: box.checked }),
    );
    return cell;
  }
  appendValue(cell, value, key === "tags");
  // A mapping is no line of text: it is edited in the YAML.
  if (!editable || !isTyped(value)) return cell;

  cell.classList.add("cm-frontmatter-editable");
  const edit = () => {
    cell.replaceChildren(
      textInput({
        label: t("editor.propertyValue", { key }),
        initial: textForInput(value),
        onCommit: (text) => {
          const next = propertyValue(key, text, value);
          if (JSON.stringify(next) !== JSON.stringify(value)) {
            apply(view, { kind: "set", key, value: next });
          } else {
            cell.replaceChildren();
            appendValue(cell, value, key === "tags");
          }
        },
        onCancel: () => {
          cell.replaceChildren();
          appendValue(cell, value, key === "tags");
        },
      }),
    );
  };
  cell.addEventListener("click", (event) => {
    if ((event.target as Element).closest("input") === null) edit();
  });
  if (open) edit();
  return cell;
}

function removeButton(view: EditorView, key: string): HTMLElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cm-frontmatter-remove";
  button.textContent = "×";
  button.setAttribute("aria-label", t("editor.removeProperty", { key }));
  button.title = t("editor.removeProperty", { key });
  button.addEventListener("click", () => apply(view, { kind: "remove", key }));
  return button;
}

/** "Add property" and "Edit YAML", or the field for the new key. */
function actions(view: EditorView, adding: boolean): HTMLElement {
  const row = document.createElement("div");
  row.className = "cm-frontmatter-actions";
  const add = actionButton(PLUS, t("editor.addProperty"));
  const yaml = actionButton(BRACKETS, t("editor.editYaml"));
  yaml.addEventListener("click", () => openSource(view));
  // The block for the first property: no YAML yet, and it goes as the
  // field closes empty.
  const first = frontmatterEnd(view.state) === null;
  const idle = first ? [add] : [add, yaml];
  const cancel = () => {
    // Not in the blur that a redraw of the editor causes.
    if (first)
      queueMicrotask(() => view.dispatch({ effects: stopAdding.of(null) }));
    else row.replaceChildren(...idle);
  };
  row.replaceChildren(...idle);

  const startAdding = () => {
    const field = textInput({
      label: t("editor.propertyName"),
      initial: "",
      onCommit: (text) => {
        const key = text.trim();
        if (key === "") {
          cancel();
          return;
        }
        // An existing key: its value is opened, nothing is added.
        const exists = readFrontmatter(
          view.state.sliceDoc(0, frontmatterEnd(view.state) ?? 0),
        )?.entries.some((entry) => entry.key === key);
        if (exists === true) {
          view.dispatch({ effects: openRequest.of({ kind: "value", key }) });
        } else {
          apply(
            view,
            { kind: "set", key, value: null },
            { kind: "value", key },
          );
        }
      },
      onCancel: cancel,
    });
    field.placeholder = t("editor.propertyName");
    row.replaceChildren(field);
  };
  add.addEventListener("click", startAdding);
  if (adding) startAdding();
  return row;
}

/** A plus. */
const PLUS = "M8 3v10M3 8h10";
/** Code brackets, as source mode in the mode menu. */
const BRACKETS = "M5 4.5 1.5 8 5 11.5M11 4.5 14.5 8 11 11.5";

/** A button below the properties: an icon drawn on 16 by 16, and a label. */
function actionButton(icon: string, label: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cm-frontmatter-action";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.5");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = svg.appendChild(
    document.createElementNS("http://www.w3.org/2000/svg", "path"),
  );
  path.setAttribute("d", icon);
  button.append(svg, label);
  return button;
}

/**
 * A field that commits on Enter or when it loses the focus, and cancels
 * on Escape. It takes the focus once it is in the page.
 */
function textInput(options: {
  label: string;
  initial: string;
  onCommit: (text: string) => void;
  onCancel: () => void;
}): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "cm-frontmatter-input";
  input.value = options.initial;
  input.setAttribute("aria-label", options.label);
  input.spellcheck = false;
  // Committing redraws the block, which takes the field away and blurs
  // it: once is enough.
  let done = false;
  const finish = (commit: boolean) => {
    if (done) return;
    done = true;
    if (commit) options.onCommit(input.value);
    else options.onCancel();
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
  requestAnimationFrame(() => {
    if (!input.isConnected) return;
    input.focus();
    input.select();
  });
  return input;
}

/** Whether a value can be typed as a line: not a mapping. */
function isTyped(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.every((item) => item === null || typeof item !== "object");
  }
  return value === null || value === undefined || typeof value !== "object";
}

/** A value as it is typed: a list as its parts apart by commas. */
function textForInput(value: unknown): string {
  if (Array.isArray(value)) return value.map((item) => String(item)).join(", ");
  return value === null || value === undefined ? "" : String(value);
}

/** Puts a value in: a list as chips, anything else as text. */
function appendValue(parent: HTMLElement, value: unknown, tags: boolean) {
  const items = Array.isArray(value) ? value : [value];
  if (items.length === 0 || (items.length === 1 && isBlank(items[0]))) {
    const blank = parent.appendChild(document.createElement("span"));
    blank.className = "cm-frontmatter-empty";
    blank.textContent = "—";
    return;
  }
  const chips = Array.isArray(value);
  for (const item of items) {
    const span = parent.appendChild(document.createElement("span"));
    if (chips) {
      span.className = tags
        ? "cm-frontmatter-chip cm-frontmatter-tag"
        : "cm-frontmatter-chip";
    }
    span.textContent = (tags ? "#" : "") + textOf(item);
  }
}

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

/** A value as text: a mapping or a list inside a list as compact JSON. */
function textOf(value: unknown): string {
  if (isBlank(value)) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
