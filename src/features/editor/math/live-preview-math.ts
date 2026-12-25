import { syntaxTree } from "@codemirror/language";
import { StateField, type EditorState, type Range } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { holdingChanged, keepsFocus } from "../held-selection";
import { frontmatterEnd } from "../live-preview/frontmatter-range";
import { mathElement, mathOf, type Formula } from "./math-render";

/**
 * Live preview of formulas (`math` in the core), as in Obsidian: `$…$` is
 * drawn in the line, `$$…$$` on its own in the middle of the note. The
 * TeX shows while the cursor is in it, and under that of a block the
 * formula as it is so far.
 *
 * A block takes several lines, which CodeMirror only lets a state field
 * replace, not a view plugin. It is replaced as text, not as a block of
 * the editor, so in a quote or a callout it stays in its box.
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

/** Blocks with no block of a formula in them: the walk stays out. */
const NO_BLOCKS =
  /^(Paragraph|FencedCode|CodeBlock|Table|HTMLBlock|CommentBlock|NoteCommentBlock|(ATX|Setext)Heading\d)$/;

function findBlocks(state: EditorState): SyntaxNode[] {
  const frontmatter = frontmatterEnd(state) ?? -1;
  const found: SyntaxNode[] = [];
  syntaxTree(state).iterate({
    enter({ name, node }) {
      if (node.to <= frontmatter || NO_BLOCKS.test(name)) return false;
      if (name !== "MathBlock") return;
      found.push(node);
      return false;
    },
  });
  return found;
}

function drawBlocks(state: EditorState, blocks: SyntaxNode[]): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  for (const node of blocks) {
    const { from, to } = node;
    const formula = mathOf(state, node);
    const editing =
      !state.readOnly &&
      state.selection.ranges.some(
        (range) => range.from <= to && range.to >= from,
      );
    if (editing) {
      const widget = new MathWidget(formula, true);
      ranges.push(Decoration.widget({ widget, side: 1 }).range(to));
      continue;
    }
    const widget = new MathWidget(formula);
    ranges.push(Decoration.replace({ widget }).range(from, to));
    if (endsCallout(state, node)) {
      // Its lines are now one, the first: the box is closed there.
      ranges.push(calloutEnd.range(state.doc.lineAt(from).from));
    }
  }
  return Decoration.set(ranges, true);
}

const calloutEnd = Decoration.line({ class: "cm-callout-last" });

/** Whether the quote a block is in ends with it, on a line further down. */
function endsCallout(state: EditorState, node: SyntaxNode): boolean {
  let quote: SyntaxNode | null = null;
  for (let up = node.parent; up !== null; up = up.parent) {
    if (up.name === "Blockquote") quote = up;
  }
  if (quote === null) return false;
  const last = state.doc.lineAt(node.to);
  return node.from < last.from && quote.to <= last.to;
}

interface Blocks {
  nodes: SyntaxNode[];
  decorations: DecorationSet;
}

const mathBlocks = StateField.define<Blocks>({
  create(state) {
    const nodes = findBlocks(state);
    return { nodes, decorations: drawBlocks(state, nodes) };
  },
  update(value, transaction) {
    const { state } = transaction;
    const changed =
      transaction.docChanged ||
      // Reading mode turned on or off.
      transaction.reconfigured ||
      // Parsing a long note finishes in the background.
      syntaxTree(transaction.startState) !== syntaxTree(state);
    if (!changed) {
      return transaction.selection === undefined || value.nodes.length === 0
        ? value
        : { ...value, decorations: drawBlocks(state, value.nodes) };
    }
    const nodes = findBlocks(state);
    return { nodes, decorations: drawBlocks(state, nodes) };
  },
  provide: (field) =>
    EditorView.decorations.from(field, (value) => value.decorations),
});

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
  mathBlocks,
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
