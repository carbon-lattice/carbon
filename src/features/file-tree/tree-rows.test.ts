import type { TreeNode } from "@carbon-lattice/core";
import { describe, expect, test } from "bun:test";
import { flatten, foldersOf, freeName, withParents } from "./tree-rows";

const note = (path: string): TreeNode => ({
  kind: "note",
  name: path.slice(path.lastIndexOf("/") + 1),
  path,
});
const tree: TreeNode[] = [
  {
    kind: "folder",
    name: "A",
    path: "A",
    children: [
      { kind: "folder", name: "B", path: "A/B", children: [note("A/B/x.md")] },
      note("A/y.md"),
    ],
  },
  note("z.md"),
];

describe("flatten", () => {
  test("shows the rows of open folders only, each at its depth", () => {
    const rows = flatten(tree, new Set(["A"]), null, "");
    expect(
      rows.map((r) => (r.kind === "node" ? `${r.depth}:${r.node.path}` : "")),
    ).toEqual(["0:A", "1:A/B", "1:A/y.md", "0:z.md"]);
  });

  test("puts the line of a new item first in its folder", () => {
    const rows = flatten(
      tree,
      new Set(["A"]),
      { kind: "new", what: "note", parent: "A" },
      "",
    );
    expect(rows[1]).toEqual({ kind: "new", what: "note", depth: 1 });
  });
});

describe("foldersOf", () => {
  test("lists folders at any depth", () => {
    expect(foldersOf(tree)).toEqual(["A", "A/B"]);
  });
});

describe("withParents", () => {
  test("opens the folders above a path", () => {
    expect([...withParents(new Set(), "A/B/x.md", "")]).toEqual(["A/B", "A"]);
  });

  test("keeps the same set when they are open already", () => {
    const open = new Set(["A", "A/B"]);
    expect(withParents(open, "A/B/x.md", "")).toBe(open);
  });
});

describe("freeName", () => {
  test("adds a number before the extension of a taken name", () => {
    expect(freeName(note("x.md"), new Set(["x.md", "x 1.md"]))).toBe("x 2.md");
  });

  test("keeps a free name", () => {
    expect(freeName(note("x.md"), new Set(["y.md"]))).toBe("x.md");
  });
});
