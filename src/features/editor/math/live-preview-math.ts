import { syntaxTree } from "@codemirror/language";
import type { EditorState, Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { holdingChanged, keepsFocus } from "../held-selection";
import { drawnBlocks } from "../live-preview/drawn-blocks";
import { frontmatterEnd } from "../live-preview/frontmatter-range";
import { mathElement, mathOf, type Formula } from "./math-render";

/**
 * Live preview of formulas (`math` in the core), as in Obsidian: `$…$` is
 * drawn in the line, `$$…$$` on its own in the middle of the note. The
 * TeX shows while the cursor is in it, and under that of a block the
 * formula as it is so far (`drawnBlocks`).
 */

class MathWidget extends WidgetType {
  constructor(
    private readonly formula: Formula,
    /** Under its TeX, which is being edited. */
    private readonly under = false,
  ) {
    super();
  }

  eq(other: MathWidget): boolean {
    return (
      other.formula.tex === this.formula.tex &&
      other.formula.display === this.formula.display &&
      other.under === this.under
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const { tex, display } = this.formula;
    const element = mathElement(tex, display, () => view.requestMeasure());
    if (this.under) element.classList.add("cm-math-under");
    return element;
  }

  /** A click goes to the editor: it puts the cursor in, to edit the TeX. */
  ignoreEvent(): boolean {
    return false;
  }
}

/** The formulas in the lines of `ranges`, but for the one being edited. */
export function decorateInlineMath(
  state: EditorState,
  visible: readonly { from: number; to: number }[],
  editing: (from: number, to: number) => boolean,
): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  const frontmatter = frontmatterEnd(state) ?? -1;
  let done = 0;
  for (const { from, to } of visible) {
    syntaxTree(state).iterate({
      from,
      to,
      enter({ name, node }) {
        // A table draws its cells itself.
        if (node.to <= frontmatter || name === "Table") return false;
        if (name !== "InlineMath" || node.from < done) return;
        if (!editing(node.from, node.to)) {
          const widget = new MathWidget(mathOf(state, node));
          ranges.push(Decoration.replace({ widget }).range(node.from, node.to));
        }
        return false;
      },
    });
    done = to;
  }
  return Decoration.set(ranges, true);
}

function decorate(view: EditorView): DecorationSet {
  return decorateInlineMath(
    view.state,
    view.visibleRanges,
    (from, to) =>
      keepsFocus(view) &&
      view.state.selection.ranges.some(
        (range) => range.from <= to && range.to >= from,
      ),
  );
}

const inlineMath = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = decorate(view);
    }

    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        update.selectionSet ||
        update.focusChanged ||
        holdingChanged(update) ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = decorate(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

export const mathPreview = [
  drawnBlocks((state, node) => {
    if (node.name !== "MathBlock") return null;
    const formula = mathOf(state, node);
    return (under) => new MathWidget(formula, under);
  }),
  inlineMath,
  EditorView.baseTheme({
    ".cm-math": { whiteSpace: "normal" },
    ".cm-math .katex": { fontSize: "1.1em" },
    ".cm-math-display": {
      display: "block",
      padding: "0.5em 0",
      textAlign: "center",
      // One wider than the note is scrolled, not cut off.
      overflowX: "auto",
      overflowY: "hidden",
    },
    ".cm-math-display .katex-display": { margin: "0" },
    ".cm-math-under": {
      marginTop: "0.25em",
      borderTop: "1px dashed var(--cb-line)",
    },
  }),
];
