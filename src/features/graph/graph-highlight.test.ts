import { describe, expect, test } from "bun:test";
import { highlightOf, linksOf, nodeStyleOf } from "./graph-highlight";
import type { Groups } from "./node-style";
import type { IndexedGraph } from "./use-graph-layout";

// a - b - c, and d alone.
const graph: IndexedGraph = {
  titles: ["a", "b", "c", "d"],
  missing: new Uint8Array(4),
  edges: Uint32Array.from([0, 1, 1, 2]),
  paths: ["a.md", "b.md", "c.md", "d.md"],
  tags: [[], [], [], []],
  indexOf: new Map(),
};
const links = linksOf(graph);
const groups: Groups = {
  of: Int8Array.from([0, 0, 1, -1]),
  legend: [],
  others: 1,
  slots: new Map(),
};

describe("linksOf", () => {
  test("lists the links of each note", () => {
    expect(links).toEqual([[0], [0, 1], [1], []]);
  });
});

describe("highlightOf", () => {
  test("a note, its neighbors and its links", () => {
    const shown = highlightOf(graph, links, 1, null, null);
    expect(shown?.node).toBe(1);
    expect([...shown!.nodes].sort()).toEqual([0, 1, 2]);
    expect(shown?.edges).toEqual([0, 1]);
  });

  test("the notes of a group and the links between them", () => {
    const shown = highlightOf(graph, links, null, 0, groups);
    expect(shown?.node).toBeNull();
    expect([...shown!.nodes]).toEqual([0, 1]);
    expect(shown?.edges).toEqual([0]);
  });

  test("the note under the pointer wins over the legend", () => {
    expect(highlightOf(graph, links, 3, 0, groups)?.node).toBe(3);
  });

  test("nothing under the pointer", () => {
    expect(highlightOf(graph, links, null, null, groups)).toBeNull();
  });
});

describe("nodeStyleOf", () => {
  test("none when all notes look alike", () => {
    expect(nodeStyleOf(graph, links, null, false)).toBeNull();
  });

  test("groups without sizes", () => {
    const style = nodeStyleOf(graph, links, groups, false);
    expect([...style!.sizes]).toEqual([1, 1, 1, 1]);
    expect(style!.groups).toBe(groups.of);
  });

  test("a note with more links is bigger", () => {
    const style = nodeStyleOf(graph, links, null, true);
    expect(style!.sizes[1]).toBeGreaterThan(style!.sizes[3]);
    expect([...style!.groups]).toEqual([-1, -1, -1, -1]);
  });
});
