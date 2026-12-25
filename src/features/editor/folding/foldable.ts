import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { frontmatterEnd } from "../live-preview/frontmatter-range";

/** A part of a note that folds under its first line. */
export interface Foldable {
  /** Where its mark is: the "#" of a heading, the "-" of an item. */
  mark: number;
  /** What is folded away: from the end of its first line to its end. */
  from: number;
  to: number;
  /** The level of a heading, 0 for an item of a list. */
  level: number;
}

const HEADING = /^(?:ATX|Setext)Heading([1-6])$/;

/** Blocks with nothing to fold in them. A quote draws a box of its own. */
const CLOSED = /^(Paragraph|Blockquote|Table|.*Block|FencedCode|.*Heading\d)$/;

/**
 * What can be folded in the note, in order: a heading with what is below
 * it, up to the next one as high, and an item of a list with more than its
 * first line. `within` limits it to those that start in a part of the note.
 */
export function foldables(
  state: EditorState,
  within: { from: number; to: number } = { from: 0, to: state.doc.length },
): Foldable[] {
  const found: Foldable[] = [];
  const frontmatter = frontmatterEnd(state) ?? -1;
  const add = (node: SyntaxNode, from: number, end: number, level: number) => {
    // Blank lines at the end stay: they part it from what comes next.
    const hidden = state.sliceDoc(from, end).trimEnd();
    if (hidden === "") return;
    found.push({ mark: node.from, from, to: from + hidden.length, level });
  };
  syntaxTree(state).iterate({
    ...within,
    enter({ name, node }) {
      if (name === "Document") return;
      if (node.to <= frontmatter) return false;
      const level = Number(HEADING.exec(name)?.[1] ?? 0);
      const inside = node.from >= within.from;
      if (level > 0 && inside && node.parent?.name === "Document") {
        add(node, state.doc.lineAt(node.to).to, sectionEnd(node, level), level);
      } else if (name === "ListItem" && inside) {
        add(node, state.doc.lineAt(node.from).to, node.to, 0);
      }
      return !CLOSED.test(name);
    },
  });
  return found;
}

/** Where what stands under a heading ends. */
function sectionEnd(heading: SyntaxNode, level: number): number {
  let last = heading;
  for (let next = heading.nextSibling; next; next = next.nextSibling) {
    const other = HEADING.exec(next.name)?.[1];
    if (other !== undefined && Number(other) <= level) break;
    last = next;
  }
  return last.to;
}

/** The innermost part `pos` is in, its first line included. */
export function foldableAt(state: EditorState, pos: number): Foldable | null {
  let inner: Foldable | null = null;
  for (const part of foldables(state)) {
    const start = state.doc.lineAt(part.mark).from;
    if (start <= pos && pos <= part.to) inner = part;
  }
  return inner;
}

/** How long folds may wait for a long note to be parsed, in ms. */
const PARSE_BUDGET = 100;

/**
 * The parts of a note by what tells them apart as it is edited: the text
 * of their first line, counted where several have the same.
 */
export function keyedFoldables(state: EditorState): Map<string, Foldable> {
  ensureSyntaxTree(state, state.doc.length, PARSE_BUDGET);
  const seen = new Map<string, number>();
  const keyed = new Map<string, Foldable>();
  for (const part of foldables(state)) {
    const text = state.doc.lineAt(part.mark).text.trim();
    const count = seen.get(text) ?? 0;
    seen.set(text, count + 1);
    keyed.set(count === 0 ? text : `${text}\n${count}`, part);
  }
  return keyed;
}
