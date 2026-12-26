import { ensureSyntaxTree, indentUnit, syntaxTree } from "@codemirror/language";
import {
  countColumn,
  type ChangeSpec,
  type EditorState,
} from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";
import { LIST, listAt } from "./list-at";

/** The two kinds of a list, by the marks of its items. */
export type ListKind = "bullet" | "ordered";

/**
 * A list as the menu of the right button finds it at a place, to change
 * its kind: the whole list with those nested in it, as `TaskGroup`.
 */
export interface ListGroup {
  /** Where the list starts. */
  from: number;
  /** Whether it or a list nested in it is of each kind. */
  has: Record<ListKind, boolean>;
}

/** How wide a tab is in Markdown, in columns. */
const TAB = 4;
/** Text indented this much more than its place is a block of code. */
const CODE_INDENT = 4;

const KINDS: Record<string, ListKind> = {
  BulletList: "bullet",
  OrderedList: "ordered",
};

/** The list at `pos`, the outermost one; `null` if `pos` is in none. */
export function listGroupAt(state: EditorState, pos: number): ListGroup | null {
  const list = listAt(syntaxTree(state), pos);
  if (list === null) return null;
  const has = { bullet: false, ordered: false };
  for (const { name } of listsIn(list)) has[KINDS[name]] = true;
  return { from: list.from, has };
}

/**
 * The changes that make the list at `pos`, and those nested in it, of
 * `kind`: bullets become numbers, each list counted from 1, or numbers
 * "-". The boxes of tasks stay. What belongs to an item moves with its
 * text where it would no longer be in it: "1. " is wider than "- ".
 */
export function changeListKind(
  state: EditorState,
  pos: number,
  kind: ListKind,
): ChangeSpec[] {
  // The whole note parsed: a list known in part would be changed in part.
  const tree = ensureSyntaxTree(state, state.doc.length, 1000);
  const list = tree && listAt(tree, pos);
  if (list === null) return [];
  const changes: ChangeSpec[] = [];
  const indents = new Map<number, Indent>();
  for (const found of listsIn(list)) {
    if (KINDS[found.name] === kind) continue;
    found.getChildren("ListItem").forEach((item, index) => {
      const mark = item.getChild("ListMark");
      if (mark === null) return;
      const insert = kind === "bullet" ? "-" : `${index + 1}.`;
      changes.push({ from: mark.from, to: mark.to, insert });
      moveContent(state, item, mark, insert, indents);
    });
  }
  for (const [end, { from, text, by }] of indents) {
    if (by === 0) continue;
    const width = countColumn(text, TAB) + by;
    changes.push({ from, to: end, insert: " ".repeat(Math.max(0, width)) });
  }
  return changes;
}

/** `list` and every list nested in it. */
function listsIn(list: SyntaxNode): SyntaxNode[] {
  const lists: SyntaxNode[] = [];
  list.cursor().iterate((node) => {
    if (LIST.test(node.name)) lists.push(node.node);
  });
  return lists;
}

/** The spaces a line starts with, inside its quote marks if any. */
interface Indent {
  from: number;
  text: string;
  /** How many columns it is to grow by. */
  by: number;
}

/**
 * Adds to `indents`, by where each ends, what the lines of `item` below
 * its first are to move by once its mark `mark` is `insert`.
 */
function moveContent(
  state: EditorState,
  item: SyntaxNode,
  mark: SyntaxNode,
  insert: string,
  indents: Map<number, Indent>,
): void {
  const first = state.doc.lineAt(mark.from);
  const before = first.text.slice(0, mark.from - first.from);
  const quotes = before.split(">").length - 1;
  // The columns are counted from inside the quote the list is in.
  const inner = before.replace(/^.*>[ ]?/, "");
  const start = countColumn(inner, TAB);
  const after = first.text.slice(mark.to - first.from);
  /** Where the text of the item stands after `written`, from its mark. */
  const contentAfter = (written: string) => {
    const bare = start + written.length;
    const space = /^[ \t]*/.exec(after)![0];
    const column = countColumn(inner + written + space, TAB);
    // Nothing after the mark, or a block of code: one space counts.
    return space.length === after.length || column - bare > CODE_INDENT
      ? bare + 1 - start
      : column - start;
  };
  const was = contentAfter(state.sliceDoc(mark.from, mark.to));
  const now = contentAfter(insert);

  const lines: { end: number; indent: Indent }[] = [];
  let least = Infinity;
  const last = state.doc.lineAt(item.to).number;
  for (let n = first.number + 1; n <= last; n++) {
    const line = state.doc.line(n);
    const quote = new RegExp(`^(?:[ \\t]*>[ ]?){${quotes}}`).exec(line.text);
    if (quote === null) continue;
    const text = /^[ \t]*/.exec(line.text.slice(quote[0].length))![0];
    const from = line.from + quote[0].length;
    if (from + text.length === line.to) continue;
    const column = countColumn(text, TAB) - start;
    // Not under the text of the item: it only runs on from the paragraph
    // above ("lazy"), and does so wherever it stands.
    if (column < was) continue;
    least = Math.min(least, column);
    lines.push({ end: from + text.length, indent: { from, text, by: 0 } });
  }
  const by = moveBy(least, was, now, state.facet(indentUnit).length);
  if (by === 0) return;
  for (const { end, indent } of lines) {
    // A line of a nested item moves with each item it is in.
    const known = indents.get(end) ?? indent;
    known.by += by;
    indents.set(end, known);
  }
}

/**
 * How far to move what stands `least` columns from the mark of an item
 * whose text goes from column `was` to `now`: as little as it can be and
 * still belong to the item. What stood right under the text stays so,
 * unless it is there by the indent of the editor, `unit`.
 */
function moveBy(least: number, was: number, now: number, unit: number): number {
  if (least === Infinity) return 0;
  if (least < now) return now - least;
  const under = least === was && least !== unit;
  // Text would become a block of code, or the other way round.
  const isCode = (content: number) => least - content >= CODE_INDENT;
  return under || isCode(was) !== isCode(now) ? now - was : 0;
}
