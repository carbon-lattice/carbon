/*
 * The layout of a tab: a tree of splits whose leaves are panes, and the
 * plain functions that find, insert, remove and tidy its parts.
 */
import type { NotePath } from "@carbon-lattice/core";

/**
 * A pane: one note at a time, with the notes it has shown, oldest first.
 * Going back and forward moves `index`; opening a note from the middle of
 * the history drops what was ahead, like a browser tab.
 */
export interface Pane {
  kind: "pane";
  /** Stays while the pane does, wherever it is moved. */
  id: number;
  history: readonly NotePath[];
  index: number;
}

/**
 * How a split lays out its parts: `row` side by side, left to right;
 * `column` one above another, top to bottom.
 */
export type SplitDirection = "row" | "column";

/**
 * Two or more parts of a tab side by side or one above another, each a
 * pane or a split the other way: a split never holds one of its own
 * direction, which would be the same as its parts in it.
 */
export interface Split {
  kind: "split";
  id: number;
  direction: SplitDirection;
  children: readonly LayoutNode[];
  /** How much of the split each part takes, in order; they add up to 1. */
  sizes: readonly number[];
}

export type LayoutNode = Pane | Split;

/** A side of a pane, where something dropped on it makes a new pane. */
export type Edge = "left" | "right" | "top" | "bottom";

/** The note a pane shows. */
export function noteOf(pane: Pane): NotePath {
  return pane.history[pane.index];
}

/** Every pane, in reading order: left to right, top to bottom. */
export function panesOf(node: LayoutNode): Pane[] {
  return node.kind === "pane" ? [node] : node.children.flatMap(panesOf);
}

/**
 * The pane beside pane `id`: at its right, the nearest one there, else
 * at its left; `undefined` if no pane stands beside it.
 */
export function paneBeside(root: LayoutNode, id: number): Pane | undefined {
  const path = pathTo(root, id);
  if (path === null) return undefined;
  for (const after of [true, false]) {
    for (let depth = path.length - 1; depth >= 0; depth--) {
      const { split, index } = path[depth];
      if (split.direction !== "row") continue;
      const node = split.children[index + (after ? 1 : -1)];
      if (node === undefined) continue;
      const panes = panesOf(node);
      return after ? panes[0] : panes[panes.length - 1];
    }
  }
  return undefined;
}

/** The splits from the root down to node `id`, with the place taken in each. */
export function pathTo(
  node: LayoutNode,
  id: number,
): { split: Split; index: number }[] | null {
  if (node.id === id) return [];
  if (node.kind === "pane") return null;
  for (let i = 0; i < node.children.length; i++) {
    const below = pathTo(node.children[i], id);
    if (below !== null) return [{ split: node, index: i }, ...below];
  }
  return null;
}

export function findSplit(node: LayoutNode, id: number): Split | undefined {
  if (node.kind === "pane") return undefined;
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findSplit(child, id);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The layout with node `id` replaced by what `change` makes of it. */
export function mapNode(
  node: LayoutNode,
  id: number,
  change: (node: LayoutNode) => LayoutNode,
): LayoutNode {
  if (node.id === id) return change(node);
  if (node.kind === "pane") return node;
  let changed = false;
  const children = node.children.map((child) => {
    const next = mapNode(child, id, change);
    if (next !== child) changed = true;
    return next;
  });
  return changed ? { ...node, children } : node;
}

/**
 * Puts `node`, a pane or a whole layout, at side `edge` of node `target`.
 * In a split of that direction it becomes a part of it beside the target,
 * taking half the target's room; else the target becomes a new split,
 * `splitId`, of the two.
 */
export function insertBeside(
  root: LayoutNode,
  target: number,
  node: LayoutNode,
  edge: Edge,
  splitId: number,
): LayoutNode {
  const direction: SplitDirection =
    edge === "left" || edge === "right" ? "row" : "column";
  const before = edge === "left" || edge === "top";
  const path = pathTo(root, target);
  if (path === null) return root;
  const parent = path[path.length - 1];
  if (parent !== undefined && parent.split.direction === direction) {
    const { split, index } = parent;
    const half = split.sizes[index] / 2;
    const at = before ? index : index + 1;
    const children = [...split.children];
    children.splice(at, 0, node);
    const sizes = split.sizes.map((size, i) => (i === index ? half : size));
    sizes.splice(at, 0, half);
    return normalize(
      mapNode(root, split.id, () => ({ ...split, children, sizes })),
    );
  }
  return normalize(
    mapNode(root, target, (old) => ({
      kind: "split",
      id: splitId,
      direction,
      children: before ? [node, old] : [old, node],
      sizes: [0.5, 0.5],
    })),
  );
}

/**
 * The layout with each split that holds one of its own direction given
 * its parts, in its room, and each split of one part replaced by it.
 */
function normalize(node: LayoutNode): LayoutNode {
  if (node.kind === "pane") return node;
  const children: LayoutNode[] = [];
  const sizes: number[] = [];
  node.children.forEach((child, i) => {
    const part = normalize(child);
    if (part.kind === "split" && part.direction === node.direction) {
      part.children.forEach((inner, j) => {
        children.push(inner);
        sizes.push(node.sizes[i] * part.sizes[j]);
      });
    } else {
      children.push(part);
      sizes.push(node.sizes[i]);
    }
  });
  if (children.length === 1) return children[0];
  return { ...node, children, sizes: normalSizes(sizes) };
}

/** Sizes that add up to 1, in the same proportions. */
export function normalSizes(sizes: readonly number[]): number[] {
  const total = sizes.reduce((sum, size) => sum + size, 0);
  return sizes.map((size) => size / total);
}

/** The layout without node `id`; `null` if nothing is left. */
export function removeNode(node: LayoutNode, id: number): LayoutNode | null {
  if (node.id === id) return null;
  if (node.kind === "pane") return node;
  const children: LayoutNode[] = [];
  const sizes: number[] = [];
  let changed = false;
  node.children.forEach((child, i) => {
    const next = removeNode(child, id);
    if (next !== child) changed = true;
    if (next === null) return;
    children.push(next);
    sizes.push(node.sizes[i]);
  });
  if (!changed) return node;
  if (children.length === 0) return null;
  return normalize({ ...node, children, sizes: normalSizes(sizes) });
}
