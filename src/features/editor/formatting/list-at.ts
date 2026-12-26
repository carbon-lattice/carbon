import type { SyntaxNode, Tree } from "@lezer/common";

/** The names of the lists in the grammar. */
export const LIST = /^(BulletList|OrderedList)$/;

/**
 * The list at `pos`, the outermost one around it, so a nested list counts
 * as part of the one it is in; `null` if `pos` is in no list.
 */
export function listAt(tree: Tree, pos: number): SyntaxNode | null {
  let list: SyntaxNode | null = null;
  for (const side of [1, -1] as const) {
    for (
      let node: SyntaxNode | null = tree.resolveInner(pos, side);
      node !== null;
      node = node.parent
    ) {
      if (LIST.test(node.name)) list = node;
    }
    if (list !== null) break;
  }
  return list;
}
