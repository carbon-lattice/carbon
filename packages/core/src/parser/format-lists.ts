import type { SyntaxNode, Tree } from "@lezer/common";

/** How wide a tab is, as the editor draws it. */
const TAB_WIDTH = 4;

const LIST = /^(BulletList|OrderedList)$/;

/** A line of the text: where it starts, and what it says. */
interface Line {
  from: number;
  text: string;
}

/**
 * The indent each line of a list should have, by the line's index, where
 * it is not that already: a nested list one `unit` (a tab, or so many
 * spaces) further in than the item it is in, and a list of the note
 * itself at the left edge. A nested list is never put less far in than
 * the text of its item starts, or it would not be nested any more: under
 * "1. " with two spaces for a unit, it goes three in. The other lines of
 * an item, as the rest of its text or code in it, move as far as its
 * marker does, so they keep their place in it.
 *
 * Only the lists of the note itself, and those in them: a list in a
 * quote stays as it is.
 */
export function listIndents(
  tree: Tree,
  lines: readonly Line[],
  unit: string,
): Map<number, string> {
  const tabs = unit === "\t";
  const step = tabs ? TAB_WIDTH : unit.length;
  // For each line, by how many columns it moves: as far as the marker of
  // the innermost item it is in.
  const shift = new Map<number, number>();
  // The lines of markers, at the indent they get.
  const marked = new Map<number, number>();

  const visit = (list: SyntaxNode, column: number | null, inner: number) => {
    for (let item = list.firstChild; item !== null; item = item.nextSibling) {
      if (item.name !== "ListItem") continue;
      const index = lineAt(lines, item.from);
      const line = lines[index];
      const indent = line.text.slice(0, item.from - line.from);
      if (!/^[ \t]*$/.test(indent)) continue;
      const from = columns(indent);
      // The note's own list at the edge; one inside an item a unit in
      // from that item, and no less far in than the item's text.
      let to = column === null ? 0 : Math.max(column + step, inner);
      if (tabs) to = Math.ceil(to / TAB_WIDTH) * TAB_WIDTH;
      const last = lineAt(lines, Math.max(item.from, item.to - 1));
      for (let at = index; at <= last; at++) shift.set(at, to - from);
      marked.set(index, to);
      // Where the text of the item starts, at its new place.
      const mark = item.getChild("ListMark");
      const markWidth = mark === null ? 1 : mark.to - mark.from;
      const after = /^ */.exec(
        line.text.slice(item.from - line.from + markWidth),
      )![0].length;
      const rest = line.text.slice(item.from - line.from + markWidth + after);
      const gap = after >= 1 && after <= 4 && rest !== "" ? after : 1;
      for (
        let child = item.firstChild;
        child !== null;
        child = child.nextSibling
      ) {
        if (LIST.test(child.name)) visit(child, to, to + markWidth + gap);
      }
    }
  };
  for (
    let node = tree.topNode.firstChild;
    node !== null;
    node = node.nextSibling
  ) {
    if (LIST.test(node.name)) visit(node, null, 0);
  }

  const indents = new Map<number, string>();
  for (const [index, by] of shift) {
    const { text } = lines[index];
    if (/^[ \t]*$/.test(text)) continue;
    const written = /^[ \t]*/.exec(text)![0];
    const to = marked.get(index) ?? Math.max(0, columns(written) + by);
    const wanted = tabs
      ? "\t".repeat(Math.floor(to / TAB_WIDTH)) + " ".repeat(to % TAB_WIDTH)
      : " ".repeat(to);
    if (wanted !== written) indents.set(index, wanted);
  }
  return indents;
}

/** How many columns `indent`, of spaces and tabs, takes up. */
function columns(indent: string): number {
  let column = 0;
  for (const char of indent) {
    column =
      char === "\t"
        ? (Math.floor(column / TAB_WIDTH) + 1) * TAB_WIDTH
        : column + 1;
  }
  return column;
}

/** The index of the line that holds `offset`. */
function lineAt(lines: readonly Line[], offset: number): number {
  let low = 0;
  let high = lines.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (lines[middle].from <= offset) low = middle;
    else high = middle - 1;
  }
  return low;
}
