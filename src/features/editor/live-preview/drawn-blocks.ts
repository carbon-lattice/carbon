/*
 * Blocks of a note drawn in place of their Markdown, as a formula or a
 * diagram: the field that replaces their lines, shared by all of them.
 */
import { syntaxTree } from "@codemirror/language";
import {
  StateField,
  type EditorState,
  type Extension,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  type DecorationSet,
  type WidgetType,
} from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { frontmatterEnd } from "./frontmatter-range";

/** Makes the widget of a block: in its place, or `under` its Markdown. */
export type DrawBlock = (under: boolean) => WidgetType;

/** A block that is drawn, and how. */
interface Drawn {
  node: SyntaxNode;
  draw: DrawBlock;
}

interface Blocks {
  found: Drawn[];
  decorations: DecorationSet;
}

/** Blocks with no other block in them: the walk does not go in. */
const LEAF =
  /^(Paragraph|FencedCode|CodeBlock|MathBlock|Table|HTMLBlock|CommentBlock|NoteCommentBlock|(ATX|Setext)Heading\d)$/;

/**
 * Whether a drawn block shows its Markdown: the cursor is in it or at its
 * edge. Not in reading mode. A field cannot see whether the editor has the
 * focus, so it counts without it too, as for a table.
 */
export function blockEdited(
  state: EditorState,
  { from, to }: { from: number; to: number },
): boolean {
  return (
    !state.readOnly &&
    state.selection.ranges.some((range) => range.from <= to && range.to >= from)
  );
}

/**
 * Draws the blocks `read` knows, `null` for any other: in place of their
 * lines while the cursor is away, under them while it is in.
 *
 * A block takes several lines, which CodeMirror only lets a state field
 * replace, not a view plugin. It is replaced as text, not as a block of
 * the editor, so in a quote or a callout it stays in its box.
 */
export function drawnBlocks(
  read: (state: EditorState, node: SyntaxNode) => DrawBlock | null,
): Extension {
  const find = (state: EditorState): Drawn[] => {
    const frontmatter = frontmatterEnd(state) ?? -1;
    const found: Drawn[] = [];
    syntaxTree(state).iterate({
      enter({ name, node }) {
        if (node.to <= frontmatter) return false;
        const draw = read(state, node);
        if (draw !== null) found.push({ node, draw });
        return draw === null && !LEAF.test(name);
      },
    });
    return found;
  };
  return StateField.define<Blocks>({
    create(state) {
      const found = find(state);
      return { found, decorations: decorate(state, found) };
    },
    update(value, transaction) {
      const { state } = transaction;
      const changed =
        transaction.docChanged ||
        // Reading mode turned on or off.
        transaction.reconfigured ||
        // Parsing a long note finishes in the background.
        syntaxTree(transaction.startState) !== syntaxTree(state);
      const found = changed ? find(state) : value.found;
      const moved = transaction.selection !== undefined && found.length > 0;
      if (!changed && !moved) return value;
      return { found, decorations: decorate(state, found) };
    },
    provide: (field) =>
      EditorView.decorations.from(field, (value) => value.decorations),
  });
}

const calloutEnd = Decoration.line({ class: "cm-callout-last" });

function decorate(state: EditorState, found: readonly Drawn[]): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  for (const { node, draw } of found) {
    const { from, to } = node;
    if (blockEdited(state, node)) {
      const widget = draw(true);
      ranges.push(Decoration.widget({ widget, side: 1 }).range(to));
      continue;
    }
    ranges.push(Decoration.replace({ widget: draw(false) }).range(from, to));
    if (endsCallout(state, node)) {
      // Its lines are now one, the first: the box is closed there.
      ranges.push(calloutEnd.range(state.doc.lineAt(from).from));
    }
  }
  return Decoration.set(ranges, true);
}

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
