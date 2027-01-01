import { syntaxTree } from "@codemirror/language";
import {
  StateEffect,
  StateField,
  type EditorState,
  type Extension,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";

/** The width before the text of each list line, in pixels, by line start. */
type Hangs = ReadonlyMap<number, number>;

/** How many columns a tab goes on to the next multiple of, as in Markdown. */
const TAB = 4;

/** The spaces and tabs a list line starts with. */
interface ListIndent {
  from: number;
  to: number;
  /** How far the mark after it is from the start of the line. */
  columns: number;
  tabs: boolean;
}

/**
 * The indents before the marks of the lists from `from` to `to`. Only
 * lines with nothing but spaces or tabs before the mark: a list in a quote
 * or a callout keeps the padding of its box. Nor one in a code block,
 * which is no list.
 */
export function listIndents(
  state: EditorState,
  from: number,
  to: number,
): ListIndent[] {
  const indents: ListIndent[] = [];
  let last = -1;
  syntaxTree(state).iterate({
    from,
    to,
    enter(node) {
      if (node.name !== "ListMark") return;
      const line = state.doc.lineAt(node.from);
      // A list that starts inside an item, as "- - text": the first mark.
      if (line.from === last || line.from === node.from) return;
      const indent = state.sliceDoc(line.from, node.from);
      if (!/^[ \t]+$/.test(indent)) return;
      last = line.from;
      let columns = 0;
      for (const char of indent) {
        columns += char === "\t" ? TAB - (columns % TAB) : 1;
      }
      indents.push({
        from: line.from,
        to: node.from,
        columns,
        tabs: indent.includes("\t"),
      });
    },
  });
  return indents;
}

/**
 * Draws the indents of lists wider than the spaces in them are, so a
 * nested item stands well apart from the line along its list (`listGuides`),
 * and alike for tabs and for the spaces in their place.
 *
 * Each in a block of its own, of a width of its own: a tab ends at the
 * next stop, counted from the edge of the text, so the line drawn back by
 * what was measured would change the width of its tab, the next measure
 * would differ, and the item would move at every click.
 */
const wideIndents = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = drawIndents(view);
    }

    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = drawIndents(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

function drawIndents({ state, viewport }: EditorView): DecorationSet {
  return Decoration.set(
    listIndents(state, viewport.from, viewport.to).map(
      ({ from, to, columns, tabs }) =>
        Decoration.mark({
          class: `cm-list-indent ${tabs ? "cm-list-indent-tabs" : ""}`,
          attributes: { style: `--cb-columns: ${columns}` },
        }).range(from, to),
    ),
  );
}

const setHangs = StateEffect.define<Hangs>();

/**
 * A list item that wraps goes on under its text, not under its mark: the
 * line is padded by what stands before the text (the indent, the dot,
 * number or checkbox and the space after it) and its first line is drawn
 * back by as much, so it stays where it was. In every mode.
 *
 * The width is measured on screen, as the marks look different in live
 * preview, source mode and while the cursor shows them: for the lines in
 * view, again after each change that can move them.
 */
export const listHangingIndent: Extension = [
  wideIndents,
  StateField.define<DecorationSet>({
    create: () => Decoration.none,
    update(decorations, tr) {
      let next = decorations.map(tr.changes);
      for (const effect of tr.effects) {
        if (effect.is(setHangs)) next = decorationsOf(effect.value, tr.state);
      }
      return next;
    },
    provide: (field) => EditorView.decorations.from(field),
  }),
  ViewPlugin.fromClass(
    class {
      /** The widths last applied, to tell whether a new measure differs. */
      private applied: Hangs = new Map();

      constructor(private readonly view: EditorView) {
        this.measure();
      }

      update(update: ViewUpdate) {
        if (
          update.transactions.some((tr) =>
            tr.effects.some((e) => e.is(setHangs)),
          )
        ) {
          return;
        }
        if (
          update.docChanged ||
          update.viewportChanged ||
          update.geometryChanged ||
          update.selectionSet ||
          update.focusChanged ||
          syntaxTree(update.startState) !== syntaxTree(update.state)
        ) {
          this.measure();
        }
      }

      private measure() {
        this.view.requestMeasure({
          key: this,
          read: (view) => measureHangs(view),
          write: (hangs, view) => {
            if (same(hangs, this.applied)) return;
            this.applied = hangs;
            // Not in the middle of the update that measured.
            queueMicrotask(() =>
              view.dispatch({ effects: setHangs.of(hangs) }),
            );
          },
        });
      }
    },
  ),
  EditorView.baseTheme({
    // Four columns, a level, are 36px at the usual size of the text.
    ".cm-list-indent": {
      display: "inline-block",
      width: "calc(var(--cb-columns) * 0.5625em)",
      // In a font with wider spaces they would go on to a second line.
      whiteSpace: "pre",
      // The spaces spread over it, for the cursor among them.
      letterSpacing: "0.28em",
    },
    ".cm-list-indent-tabs": { letterSpacing: "normal", tabSize: "2.25em" },
    // A block of its own (`flow-root`): beside an image the text goes
    // round, the line stands beside it whole, its padding from the edge
    // of the image. Otherwise the image would take the padding and the
    // first line, drawn back, would go under its margin, the mark and
    // the cursor with it.
    ".cm-line.cm-list-hang": {
      display: "flow-root",
      paddingLeft: "var(--cb-hang)",
      textIndent: "calc(-1 * var(--cb-hang))",
    },
    // The indent is inherited: a block inside the line, as the dot of a
    // bullet (an absolute `::after`) or a checkbox, would be drawn back
    // too, away from its place.
    ".cm-line.cm-list-hang *, .cm-line.cm-list-hang *::before, .cm-line.cm-list-hang *::after":
      { textIndent: "0" },
  }),
];

/**
 * How far the text of each list line in view starts from the start of the
 * line. Only lines with nothing but spaces or tabs before the mark: a list
 * in a quote or a callout keeps the padding of its box.
 */
function measureHangs(view: EditorView): Hangs {
  const { state } = view;
  const hangs = new Map<number, number>();
  const { from, to } = view.viewport;
  syntaxTree(state).iterate({
    from,
    to,
    enter(node) {
      if (node.name !== "ListMark") return;
      const line = state.doc.lineAt(node.from);
      if (hangs.has(line.from)) return;
      if (!/^[ \t]*$/.test(state.sliceDoc(line.from, node.from))) return;
      const marker = node.node.parent?.getChild("Task")?.getChild("TaskMarker");
      let text = marker?.to ?? node.to;
      while (text < line.to && /[ \t]/.test(state.sliceDoc(text, text + 1))) {
        text++;
      }
      if (text >= line.to) return;
      const start = view.coordsAtPos(line.from, 1);
      const end = view.coordsAtPos(text, 1);
      if (start === null || end === null) return;
      const shift = line.from === node.from ? rawShift(view, line.from) : 0;
      const hang = Math.round(end.left - start.left + shift);
      if (hang > 0) hangs.set(line.from, hang);
    },
  });
  return hangs;
}

/**
 * How far the "- [ ]" a line starts with is moved from its start, in
 * pixels of the screen (`rawTaskStart`); 0 if it starts with no such.
 */
function rawShift(view: EditorView, at: number): number {
  const start = lineElement(view, at)?.querySelector(".cm-task-raw-start");
  return start
    ? parseFloat(getComputedStyle(start).marginLeft) * view.scaleX
    : 0;
}

/** The line of text at `at` on the page. */
export function lineElement(view: EditorView, at: number): Element | null {
  const { node } = view.domAtPos(at);
  const element = node instanceof Element ? node : node.parentElement;
  return element?.closest(".cm-line") ?? null;
}

function decorationsOf(hangs: Hangs, state: EditorState): DecorationSet {
  const ranges = [...hangs]
    .filter(([at]) => at <= state.doc.length)
    .sort(([a], [b]) => a - b)
    .map(([at, hang]) =>
      Decoration.line({
        class: "cm-list-hang",
        attributes: { style: `--cb-hang: ${hang}px` },
      }).range(state.doc.lineAt(at).from),
    );
  return Decoration.set(ranges, true);
}

function same(a: Hangs, b: Hangs): boolean {
  if (a.size !== b.size) return false;
  for (const [at, hang] of a) if (b.get(at) !== hang) return false;
  return true;
}
