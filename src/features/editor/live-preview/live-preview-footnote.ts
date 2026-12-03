import { syntaxTree } from "@codemirror/language";
import type { EditorState, Range } from "@codemirror/state";
import type { SyntaxNode, Tree } from "@lezer/common";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { noteFootnotes, type NoteFootnotes } from "@carbon-lattice/core";
import { frontmatterEnd } from "./frontmatter-range";
import { holdingChanged, keepsFocus } from "../held-selection";

/**
 * Live preview of footnotes (`footnote` in the core), as in Obsidian: a
 * reference, `[^1]` or `^[a note in place]`, shows as its number, raised,
 * and a definition starts with the number of its footnote instead of
 * "[^1]:". The Markdown shows while the cursor is in it. A click on the
 * number of a reference goes to its definition, one on the number of a
 * definition back to the first reference. A reference to a label with no
 * definition is no footnote: it stays as written.
 */
export const footnotePreview = [
  ViewPlugin.fromClass(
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
  ),
  EditorView.baseTheme({
    ".cm-footnote-ref": {
      verticalAlign: "super",
      fontSize: "0.75em",
      lineHeight: "0",
      padding: "0 0.1em",
      color: "var(--cb-link)",
      cursor: "pointer",
      fontVariantNumeric: "tabular-nums",
    },
    ".cm-footnote-ref:hover": { color: "var(--cb-fg)" },
    ".cm-footnote-def": {
      color: "var(--cb-faint)",
      cursor: "pointer",
      fontVariantNumeric: "tabular-nums",
    },
    ".cm-footnote-def:hover": { color: "var(--cb-fg)" },
  }),
];

/** The footnotes of the note of `state`, worked out once for each tree. */
const cache = new WeakMap<Tree, NoteFootnotes>();
export function footnotesOf(state: EditorState): NoteFootnotes {
  const tree = syntaxTree(state);
  let found = cache.get(tree);
  if (found === undefined) {
    found = noteFootnotes(tree, (from, to) => state.sliceDoc(from, to));
    cache.set(tree, found);
  }
  return found;
}

/** Where a click on a number goes. */
type Target =
  | { kind: "definition"; label: string }
  | { kind: "reference"; label: string }
  | { kind: "none" };

/** The number of a footnote, in place of its Markdown. */
class NumberWidget extends WidgetType {
  constructor(
    private readonly number: number,
    private readonly definition: boolean,
    private readonly target: Target,
  ) {
    super();
  }

  eq(other: NumberWidget): boolean {
    return (
      other.number === this.number &&
      other.definition === this.definition &&
      JSON.stringify(other.target) === JSON.stringify(this.target)
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const number = document.createElement(this.definition ? "span" : "sup");
    number.className = this.definition ? "cm-footnote-def" : "cm-footnote-ref";
    number.textContent = this.definition
      ? `${this.number}.`
      : String(this.number);
    const target = this.target;
    if (target.kind !== "none") {
      // On press, not on click, as a task box: the press would otherwise
      // put the cursor next to the number and show the Markdown.
      number.addEventListener("mousedown", (event) => {
        if (event.button !== 0) return;
        const to = jumpTarget(view.state, target);
        if (to === null) return;
        event.preventDefault();
        view.dispatch({
          selection: { anchor: to },
          effects: EditorView.scrollIntoView(to, { y: "center" }),
        });
        view.focus();
      });
    }
    return number;
  }

  /**
   * A number that goes somewhere takes its own presses; the one of an
   * inline footnote lets the editor put the cursor in it, to show it.
   */
  ignoreEvent(): boolean {
    return this.target.kind !== "none";
  }
}

/**
 * Where a click on a number puts the cursor: at the text of the
 * definition, or right after the first reference.
 */
function jumpTarget(state: EditorState, target: Target): number | null {
  const footnotes = footnotesOf(state);
  if (target.kind === "definition") {
    return footnotes.definitions.get(target.label)?.textFrom ?? null;
  }
  if (target.kind === "reference") {
    const start = footnotes.references.get(target.label)?.[0];
    // After "[^label]".
    return start === undefined ? null : start + target.label.length + 3;
  }
  return null;
}

const NONE: Target = { kind: "none" };
const hide = Decoration.replace({});

/** The label of a reference or a definition, as written. */
function labelOf(state: EditorState, node: SyntaxNode): string {
  const label = node.getChild("FootnoteLabel");
  return label === null ? "" : state.sliceDoc(label.from, label.to);
}

function decorate(view: EditorView): DecorationSet {
  const { state } = view;
  const ranges: Range<Decoration>[] = [];
  const editing = (from: number, to: number) =>
    keepsFocus(view) &&
    state.selection.ranges.some(
      (range) => range.from <= to && range.to >= from,
    );
  const frontmatter = frontmatterEnd(state) ?? -1;
  let footnotes: NoteFootnotes | null = null;
  const all = () => (footnotes ??= footnotesOf(state));
  const number = (widget: NumberWidget, from: number, to: number) =>
    ranges.push(Decoration.replace({ widget }).range(from, to));
  let done = 0;
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter({ name, node }) {
        if (node.to <= frontmatter) return false;
        if (node.from < done) return;
        if (name === "FootnoteReference") {
          const label = labelOf(state, node);
          const n = all().numbers.get(label);
          if (n !== undefined && !editing(node.from, node.to)) {
            const target: Target = { kind: "definition", label };
            number(new NumberWidget(n, false, target), node.from, node.to);
          }
          return false;
        }
        if (name === "InlineFootnote") {
          const n = all().inline.get(node.from);
          if (n === undefined || editing(node.from, node.to)) return;
          number(new NumberWidget(n, false, NONE), node.from, node.to);
          return false;
        }
        if (name !== "FootnoteDefinition") return;
        const label = labelOf(state, node);
        const n = all().numbers.get(label);
        const definition = all().definitions.get(label);
        // The first definition of a label only: a second is no footnote.
        if (n === undefined || definition?.from !== node.from) return;
        const line = state.doc.lineAt(node.from);
        if (editing(line.from, line.to)) return;
        const target: Target = { kind: "reference", label };
        number(new NumberWidget(n, true, target), node.from, definition.markTo);
        // One space after the number, as after the mark of a list item.
        const spaceEnd = Math.min(definition.textFrom, definition.markTo + 1);
        if (spaceEnd < definition.textFrom) {
          ranges.push(hide.range(spaceEnd, definition.textFrom));
        }
      },
    });
    done = to;
  }
  return Decoration.set(ranges, true);
}
