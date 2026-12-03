import type { Highlight, NodeStyle } from "./graph-renderer";
import { sizeFor, type Groups } from "./node-style";
import type { IndexedGraph } from "./use-graph-layout";

/*
 * What a graph draws apart from its layout, worked out from the graph:
 * the links of each note, the sizes and colors of the notes, and which
 * notes and links stand out under the pointer.
 */

/** The links of each note of `graph`, by their index in its edges / 2. */
export function linksOf(graph: IndexedGraph): number[][] {
  const links: number[][] = graph.titles.map(() => []);
  for (let edge = 0; edge < graph.edges.length / 2; edge++) {
    links[graph.edges[edge * 2]].push(edge);
    links[graph.edges[edge * 2 + 1]].push(edge);
  }
  return links;
}

/**
 * How big and in which color each note is drawn: sized by its links if
 * `sizeByLinks`, colored by its group. `null` when they are all alike.
 */
export function nodeStyleOf(
  graph: IndexedGraph,
  links: readonly (readonly number[])[],
  groups: Groups | null,
  sizeByLinks: boolean,
): NodeStyle | null {
  if (!sizeByLinks && groups === null) return null;
  const count = graph.titles.length;
  return {
    sizes: sizeByLinks
      ? Float32Array.from(links, (own) => sizeFor(own.length))
      : new Float32Array(count).fill(1),
    groups: groups?.of ?? new Int8Array(count).fill(-1),
  };
}

/**
 * What stands out: the note under the pointer, its neighbors and its
 * links; or, with no note under it, the notes of the group under the
 * pointer in the legend and the links between them; or nothing.
 */
export function highlightOf(
  graph: IndexedGraph,
  links: readonly (readonly number[])[],
  hovered: number | null,
  legendHover: number | null,
  groups: Groups | null,
): Highlight | null {
  if (hovered === null && legendHover !== null && groups !== null) {
    const nodes = new Set<number>();
    groups.of.forEach((slot, i) => {
      if (slot === legendHover) nodes.add(i);
    });
    const edges: number[] = [];
    for (let edge = 0; edge < graph.edges.length / 2; edge++) {
      const a = graph.edges[edge * 2];
      const b = graph.edges[edge * 2 + 1];
      if (nodes.has(a) && nodes.has(b)) edges.push(edge);
    }
    return { node: null, nodes, edges };
  }
  if (hovered === null) return null;
  const edges = links[hovered];
  const nodes = new Set([hovered]);
  for (const edge of edges) {
    nodes.add(graph.edges[edge * 2]);
    nodes.add(graph.edges[edge * 2 + 1]);
  }
  return { node: hovered, nodes, edges };
}
