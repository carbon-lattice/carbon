import { describe, expect, test } from "bun:test";
import {
  activePaneOf,
  initialWorkspace,
  noteOf,
  panesOf,
  parseWorkspace,
  workspaceReducer,
  type LayoutNode,
  type OpenTarget,
  type WorkspaceAction,
  type WorkspaceState,
} from "./workspace-state";

const run = (state: WorkspaceState, ...actions: WorkspaceAction[]) =>
  actions.reduce(workspaceReducer, state);
const open = (path: string, target: OpenTarget = "here"): WorkspaceAction => ({
  type: "open",
  path,
  target,
});
/** The notes of the tabs of each pane, in reading order. */
const notes = (state: WorkspaceState) =>
  panesOf(state.root).map((pane) => pane.tabs.map(noteOf));
/** The layout as nested arrays: `row[...]`, `column[...]`, a pane's notes. */
const shape = (node: LayoutNode): unknown =>
  node.kind === "pane"
    ? node.tabs.map(noteOf).join(",")
    : { [node.direction]: node.children.map(shape) };
const paneId = (state: WorkspaceState, index: number) =>
  panesOf(state.root)[index].id;
const tabId = (state: WorkspaceState, pane: number, tab = 0) =>
  panesOf(state.root)[pane].tabs[tab].id;
const activeNote = (state: WorkspaceState) => {
  const pane = activePaneOf(state);
  const tab = pane.tabs.find((t) => t.id === pane.activeId);
  return tab === undefined ? null : noteOf(tab);
};

describe("tabs of the same note", () => {
  test("a new tab of a note open in the pane is made all the same", () => {
    const state = run(initialWorkspace("a.md"), open("a.md", "newTab"));
    expect(notes(state)).toEqual([["a.md", "a.md"]]);
    const pane = activePaneOf(state);
    expect(pane.activeId).toBe(pane.tabs[1].id);
  });

  test("opening a note here goes to its tab in the pane", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "newTab"));
    const state = run(start, open("a.md"));
    expect(notes(state)).toEqual([["a.md", "b.md"]]);
    expect(activePaneOf(state).activeId).toBe(tabId(state, 0));
  });

  test("a note open in another pane is opened here too", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "beside"));
    const state = run(start, open("a.md"));
    expect(notes(state)).toEqual([["a.md"], ["a.md"]]);
    expect(state.activePane).toBe(paneId(state, 1));
  });

  test("a rename keeps the tabs of a note", () => {
    const start = run(initialWorkspace("a.md"), open("a.md", "splitRight"));
    const state = run(start, { type: "moved", from: "a.md", to: "c.md" });
    expect(notes(state)).toEqual([["c.md"], ["c.md"]]);
  });

  test("a deletion elsewhere keeps the tabs of a note", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("a.md", "newTab"),
      open("b.md", "newTab"),
    );
    const state = run(start, { type: "removed", path: "b.md" });
    expect(notes(state)).toEqual([["a.md", "a.md"]]);
  });
});

describe("splits", () => {
  test("split right and down make a tree", () => {
    const state = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "splitDown"),
    );
    expect(shape(state.root)).toEqual({
      row: ["a.md", { column: ["b.md", "c.md"] }],
    });
    expect(activeNote(state)).toBe("c.md");
  });

  test("a split of the same direction takes the new pane in", () => {
    const state = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      { type: "focusPane", id: 0 },
      open("c.md", "splitRight"),
    );
    expect(shape(state.root)).toEqual({ row: ["a.md", "c.md", "b.md"] });
    if (state.root.kind !== "split") throw new Error("not split");
    expect(state.root.sizes).toEqual([0.25, 0.25, 0.5]);
  });

  test("splitting a tab opens its note in the new pane", () => {
    const start = initialWorkspace("a.md");
    const state = run(start, {
      type: "split",
      id: tabId(start, 0),
      direction: "column",
    });
    expect(shape(state.root)).toEqual({ column: ["a.md", "a.md"] });
  });

  test("closing the last tab of a pane removes it and its split", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "splitDown"),
    );
    const state = run(start, { type: "close", id: tabId(start, 2) });
    expect(shape(state.root)).toEqual({ row: ["a.md", "b.md"] });
    // The pane that takes its place in reading order: the last one.
    expect(activeNote(state)).toBe("b.md");
  });

  test("a split left inside one of its direction gives it its parts", () => {
    // row[a, column[b, row[c, d]]]: closing b leaves row[c, d] in the row.
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "splitDown"),
      open("d.md", "splitRight"),
    );
    expect(shape(start.root)).toEqual({
      row: ["a.md", { column: ["b.md", { row: ["c.md", "d.md"] }] }],
    });
    const state = run(start, { type: "close", id: tabId(start, 1) });
    expect(shape(state.root)).toEqual({ row: ["a.md", "c.md", "d.md"] });
    if (state.root.kind !== "split") throw new Error("not split");
    expect(state.root.sizes).toEqual([0.5, 0.25, 0.25]);
  });

  test("beside reuses the pane at the right, else the left", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "beside"));
    expect(shape(start.root)).toEqual({ row: ["a.md", "b.md"] });
    const back = run(start, open("c.md", "beside"));
    expect(shape(back.root)).toEqual({ row: ["c.md", "b.md"] });
    expect(back.activePane).toBe(paneId(back, 0));
    const again = run(back, open("d.md", "beside"));
    expect(shape(again.root)).toEqual({ row: ["c.md", "d.md"] });
  });

  test("resize sets the sizes of a split", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "splitRight"));
    const state = run(start, {
      type: "resize",
      id: start.root.id,
      sizes: [3, 1],
    });
    if (state.root.kind !== "split") throw new Error("not split");
    expect(state.root.sizes).toEqual([0.75, 0.25]);
  });
});

describe("moving tabs", () => {
  test("a tab moves to another pane, which is left without it", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "newTab"),
      open("c.md", "splitRight"),
    );
    const state = run(start, {
      type: "moveTab",
      id: tabId(start, 0, 1),
      to: { pane: paneId(start, 1), index: 0 },
    });
    expect(notes(state)).toEqual([["a.md"], ["b.md", "c.md"]]);
    expect(activeNote(state)).toBe("b.md");
  });

  test("the last tab of a pane moved away takes the pane with it", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "splitRight"));
    const state = run(start, {
      type: "moveTab",
      id: tabId(start, 1),
      to: { pane: paneId(start, 0) },
    });
    expect(shape(state.root)).toEqual("a.md,b.md");
  });

  test("a tab moves in its own row", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "newTab"),
      open("c.md", "newTab"),
    );
    const state = run(start, {
      type: "moveTab",
      id: tabId(start, 0, 0),
      to: { pane: paneId(start, 0), index: 3 },
    });
    expect(notes(state)).toEqual([["b.md", "c.md", "a.md"]]);
  });

  test("a tab dropped on a side makes a pane there", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "newTab"));
    const state = run(start, {
      type: "moveTab",
      id: tabId(start, 0, 1),
      to: { pane: paneId(start, 0), edge: "top" },
    });
    expect(shape(state.root)).toEqual({ column: ["b.md", "a.md"] });
  });

  test("the only tab of a pane dropped beside itself changes nothing", () => {
    const start = initialWorkspace("a.md");
    const state = run(start, {
      type: "moveTab",
      id: tabId(start, 0),
      to: { pane: paneId(start, 0), edge: "left" },
    });
    expect(state).toBe(start);
  });
});

describe("saved workspace", () => {
  test("reads back what it wrote", () => {
    const state = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "splitDown"),
    );
    expect(parseWorkspace(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  test("refuses what is not a workspace", () => {
    expect(parseWorkspace(null)).toBeNull();
    expect(
      parseWorkspace({ root: { kind: "pane" }, activePane: 0, nextId: 1 }),
    ).toBeNull();
    const twice = {
      root: {
        kind: "split",
        id: 5,
        direction: "row",
        sizes: [1, 1],
        children: [
          {
            kind: "pane",
            id: 1,
            tabs: [{ id: 2, history: ["a.md"], index: 0 }],
            activeId: 2,
          },
          {
            kind: "pane",
            id: 1,
            tabs: [{ id: 3, history: ["b.md"], index: 0 }],
            activeId: 3,
          },
        ],
      },
      activePane: 1,
      nextId: 6,
    };
    expect(parseWorkspace(twice)).toBeNull();
  });
});
