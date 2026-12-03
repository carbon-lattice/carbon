import { describe, expect, test } from "bun:test";
import {
  activePaneOf,
  activeTabOf,
  initialWorkspace,
  workspaceReducer,
  type OpenTarget,
  type WorkspaceAction,
  type WorkspaceState,
} from "./workspace-state";
import { noteOf, panesOf, type LayoutNode } from "./layout-tree";
import { parseWorkspace } from "./workspace-parse";

const run = (state: WorkspaceState, ...actions: WorkspaceAction[]) =>
  actions.reduce(workspaceReducer, state);
const open = (path: string, target: OpenTarget = "here"): WorkspaceAction => ({
  type: "open",
  path,
  target,
});
/** The layout as nested objects: `{ row: [...] }`, `{ column: [...] }`, a pane's note. */
const shape = (node: LayoutNode): unknown =>
  node.kind === "pane"
    ? noteOf(node)
    : { [node.direction]: node.children.map(shape) };
/** Each tab's layout, in order. */
const tabs = (state: WorkspaceState) =>
  state.tabs.map((tab) => shape(tab.root));
const activeNote = (state: WorkspaceState) => {
  const tab = activeTabOf(state);
  return tab === undefined ? null : noteOf(activePaneOf(tab));
};
const paneId = (state: WorkspaceState, tab: number, pane = 0) =>
  panesOf(state.tabs[tab].root)[pane].id;
const tabId = (state: WorkspaceState, tab: number) => state.tabs[tab].id;

describe("tabs", () => {
  test("a note opens in the active pane, as a step of its history", () => {
    const state = run(initialWorkspace("a.md"), open("b.md"));
    expect(tabs(state)).toEqual(["b.md"]);
    expect(run(state, { type: "back" }).tabs.map((t) => shape(t.root))).toEqual(
      ["a.md"],
    );
  });

  test("a note opens in a new tab after the active one", () => {
    const state = run(
      initialWorkspace("a.md"),
      open("b.md", "newTab"),
      { type: "activateTab", id: 2 },
      open("c.md", "newTab"),
    );
    expect(tabs(state)).toEqual(["a.md", "c.md", "b.md"]);
  });

  test("a note open in another tab is gone to there", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "newTab"));
    const state = run(start, open("a.md"));
    expect(tabs(state)).toEqual(["a.md", "b.md"]);
    expect(state.activeTab).toBe(tabId(state, 0));
  });

  test("in the pane, a note opens there all the same", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "newTab"));
    const state = run(start, open("a.md", "pane"));
    expect(tabs(state)).toEqual(["a.md", "a.md"]);
  });

  test("closing the shown tab shows the one that took its place", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "newTab"),
      open("c.md", "newTab"),
      { type: "activateTab", id: 4 },
    );
    const state = run(start, { type: "closeTab", id: 4 });
    expect(tabs(state)).toEqual(["a.md", "c.md"]);
    expect(activeNote(state)).toBe("c.md");
  });

  test("a tab moves in the row", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "newTab"),
      open("c.md", "newTab"),
    );
    const state = run(start, {
      type: "moveTab",
      id: tabId(start, 0),
      to: { index: 3 },
    });
    expect(tabs(state)).toEqual(["b.md", "c.md", "a.md"]);
  });
});

describe("panes of a tab", () => {
  test("split right and down make a tree in the tab", () => {
    const state = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "splitDown"),
    );
    expect(tabs(state)).toEqual([
      { row: ["a.md", { column: ["b.md", "c.md"] }] },
    ]);
    expect(activeNote(state)).toBe("c.md");
  });

  test("a split of the same direction takes the new pane in", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "splitRight"));
    const state = run(
      start,
      { type: "focusPane", id: paneId(start, 0, 0) },
      open("c.md", "splitRight"),
    );
    expect(tabs(state)).toEqual([{ row: ["a.md", "c.md", "b.md"] }]);
    const root = state.tabs[0].root;
    if (root.kind !== "split") throw new Error("not split");
    expect(root.sizes).toEqual([0.25, 0.25, 0.5]);
  });

  test("splitting a pane opens its note beside it", () => {
    const start = initialWorkspace("a.md");
    const state = run(start, {
      type: "split",
      id: paneId(start, 0),
      direction: "column",
    });
    expect(tabs(state)).toEqual([{ column: ["a.md", "a.md"] }]);
  });

  test("closing a pane gives its room to the others; the last closes the tab", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "splitDown"),
    );
    const closed = run(start, { type: "closePane", id: paneId(start, 0, 2) });
    expect(tabs(closed)).toEqual([{ row: ["a.md", "b.md"] }]);
    // The pane that takes its place in reading order: the last one.
    expect(activeNote(closed)).toBe("b.md");
    const gone = run(
      closed,
      { type: "closePane", id: paneId(closed, 0, 0) },
      { type: "closePane", id: paneId(closed, 0, 1) },
    );
    expect(gone.tabs).toEqual([]);
    expect(gone.activeTab).toBeNull();
  });

  test("a split left inside one of its direction gives it its parts", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "splitDown"),
      open("d.md", "splitRight"),
    );
    expect(tabs(start)).toEqual([
      { row: ["a.md", { column: ["b.md", { row: ["c.md", "d.md"] }] }] },
    ]);
    const state = run(start, { type: "closePane", id: paneId(start, 0, 1) });
    expect(tabs(state)).toEqual([{ row: ["a.md", "c.md", "d.md"] }]);
    const root = state.tabs[0].root;
    if (root.kind !== "split") throw new Error("not split");
    expect(root.sizes).toEqual([0.5, 0.25, 0.25]);
  });

  test("beside reuses the pane at the right, else the left", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "beside"));
    expect(tabs(start)).toEqual([{ row: ["a.md", "b.md"] }]);
    const back = run(start, open("c.md", "beside"));
    expect(tabs(back)).toEqual([{ row: ["c.md", "b.md"] }]);
    expect(activeNote(back)).toBe("c.md");
  });

  test("resize sets the sizes of a split", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "splitRight"));
    const state = run(start, {
      type: "resize",
      id: start.tabs[0].root.id,
      sizes: [3, 1],
    });
    const root = state.tabs[0].root;
    if (root.kind !== "split") throw new Error("not split");
    expect(root.sizes).toEqual([0.75, 0.25]);
  });

  test("history is the pane's own", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md"),
    );
    const state = run(start, { type: "back" });
    expect(tabs(state)).toEqual([{ row: ["a.md", "b.md"] }]);
  });
});

describe("moving", () => {
  test("a tab dropped beside a pane joins that tab", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "newTab"), {
      type: "activateTab",
      id: 2,
    });
    const state = run(start, {
      type: "moveTab",
      id: tabId(start, 1),
      to: { pane: paneId(start, 0), edge: "left" },
    });
    expect(tabs(state)).toEqual([{ row: ["b.md", "a.md"] }]);
    expect(activeNote(state)).toBe("b.md");
  });

  test("a tab is not dropped into itself", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "splitRight"));
    const state = run(start, {
      type: "moveTab",
      id: tabId(start, 0),
      to: { pane: paneId(start, 0), edge: "top" },
    });
    expect(state).toBe(start);
  });

  test("a pane dragged to the row of tabs becomes a tab there", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "splitRight"));
    const state = run(start, {
      type: "movePane",
      id: paneId(start, 0, 1),
      to: { index: 0 },
    });
    expect(tabs(state)).toEqual(["b.md", "a.md"]);
    expect(activeNote(state)).toBe("b.md");
  });

  test("the only pane of a tab dragged to the row moves the tab", () => {
    const start = run(initialWorkspace("a.md"), open("b.md", "newTab"));
    const state = run(start, {
      type: "movePane",
      id: paneId(start, 1),
      to: { index: 0 },
    });
    expect(tabs(state)).toEqual(["b.md", "a.md"]);
  });

  test("a pane dropped beside another moves there", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "splitRight"),
    );
    const state = run(start, {
      type: "movePane",
      id: paneId(start, 0, 2),
      to: { pane: paneId(start, 0, 0), edge: "bottom" },
    });
    expect(tabs(state)).toEqual([
      { row: [{ column: ["a.md", "c.md"] }, "b.md"] },
    ]);
  });
});

describe("notes moved and deleted", () => {
  test("a rename follows the note in every pane", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("a.md", "splitRight"),
      open("a.md", "newTab"),
    );
    const state = run(start, { type: "moved", from: "a.md", to: "c.md" });
    expect(tabs(state)).toEqual([{ row: ["c.md", "c.md"] }, "c.md"]);
  });

  test("a deleted note leaves its panes and tabs", () => {
    const start = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("b.md", "newTab"),
    );
    const state = run(start, { type: "removed", path: "b.md" });
    expect(tabs(state)).toEqual(["a.md"]);
  });
});

describe("saved workspace", () => {
  test("reads back what it wrote", () => {
    const state = run(
      initialWorkspace("a.md"),
      open("b.md", "splitRight"),
      open("c.md", "newTab"),
    );
    expect(parseWorkspace(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  test("refuses what is not a workspace", () => {
    expect(parseWorkspace(null)).toBeNull();
    // The layout of the version before: panes of tabs.
    expect(
      parseWorkspace({
        root: { kind: "pane", id: 0, tabs: [], activeId: null },
        activePane: 0,
        nextId: 1,
      }),
    ).toBeNull();
    const twice = {
      tabs: [
        {
          id: 1,
          root: { kind: "pane", id: 2, history: ["a.md"], index: 0 },
          activePane: 2,
        },
        {
          id: 3,
          root: { kind: "pane", id: 2, history: ["b.md"], index: 0 },
          activePane: 2,
        },
      ],
      activeTab: 1,
      nextId: 4,
    };
    expect(parseWorkspace(twice)).toBeNull();
  });
});
