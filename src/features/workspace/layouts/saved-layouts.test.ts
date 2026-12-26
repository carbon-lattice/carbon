import { describe, expect, test } from "bun:test";
import { noteOf, panesOf } from "../layout-tree";
import {
  initialWorkspace,
  workspaceReducer,
  type WorkspaceAction,
  type WorkspaceState,
} from "../workspace-state";
import {
  onlyExisting,
  parseLayouts,
  withLayout,
  withMoved,
  type PanelsLayout,
} from "./saved-layouts";

const PANELS: PanelsLayout = {
  toolbar: true,
  left: { open: true, width: 0.22, view: "files" },
  right: { open: false, width: 0.2, view: "outline" },
};

/** Tabs "b" (gone to from "a"), and "c" split with "d" at its right. */
const STATE = (
  [
    { type: "open", path: "b.md", target: "here" },
    { type: "open", path: "c.md", target: "newTab" },
    { type: "open", path: "d.md", target: "splitRight" },
  ] satisfies WorkspaceAction[]
).reduce<WorkspaceState>(workspaceReducer, initialWorkspace("a.md"));

const notes = (state: WorkspaceState) =>
  state.tabs.map((tab) => panesOf(tab.root).map(noteOf));

describe("withLayout", () => {
  test("keeps the notes shown, without the history of the panes", () => {
    const [layout] = withLayout([], "1", "Work", STATE, PANELS);
    expect(notes(layout.workspace)).toEqual([["b.md"], ["c.md", "d.md"]]);
    expect(panesOf(layout.workspace.tabs[0].root)[0].history).toEqual(["b.md"]);
    expect(layout.workspace.activeTab).toBe(STATE.activeTab);
  });

  test("a name taken is saved over, in its place and with its id", () => {
    const two = withLayout(
      withLayout([], "1", "Work", STATE, PANELS),
      "2",
      "Home",
      STATE,
      PANELS,
    );
    const saved = withLayout(two, "3", "Work", initialWorkspace(null), PANELS);
    expect(saved.map(({ id, name }) => [id, name])).toEqual([
      ["1", "Work"],
      ["2", "Home"],
    ]);
    expect(saved[0].workspace.tabs).toEqual([]);
  });
});

test("the layouts follow a note that is moved", () => {
  const layouts = withLayout([], "1", "Work", STATE, PANELS);
  const [moved] = withMoved(layouts, "c.md", "x/c.md");
  expect(notes(moved.workspace)).toEqual([["b.md"], ["x/c.md", "d.md"]]);
});

test("onlyExisting closes the panes and tabs of notes that are gone", () => {
  const [{ workspace }] = withLayout([], "1", "Work", STATE, PANELS);
  expect(notes(onlyExisting(workspace, new Set(["d.md"])))).toEqual([["d.md"]]);
  expect(onlyExisting(workspace, new Set()).activeTab).toBeNull();
});

describe("parseLayouts", () => {
  const layouts = withLayout([], "1", "Work", STATE, PANELS);

  test("gives back what was stored", () => {
    expect(parseLayouts(JSON.parse(JSON.stringify(layouts)))).toEqual(layouts);
  });

  test("leaves out the damaged ones", () => {
    expect(parseLayouts(null)).toEqual([]);
    expect(
      parseLayouts([
        null,
        { ...layouts[0], workspace: {} },
        { ...layouts[0], panels: { ...PANELS, left: { open: true } } },
        layouts[0],
      ]),
    ).toEqual(layouts);
  });
});

test("restoring gives every tab and pane a new id", () => {
  const restored = workspaceReducer(STATE, { type: "restore", state: STATE });
  expect(notes(restored)).toEqual(notes(STATE));
  const ids = (state: WorkspaceState) =>
    state.tabs.flatMap((tab) => [
      tab.id,
      ...panesOf(tab.root).map((p) => p.id),
    ]);
  expect(ids(restored).filter((id) => ids(STATE).includes(id))).toEqual([]);
  expect(Math.max(...ids(restored))).toBeLessThan(restored.nextId);
  const active = restored.tabs.findIndex((t) => t.id === restored.activeTab);
  expect(active).toBe(1);
  expect(
    panesOf(restored.tabs[1].root).some(
      (p) => p.id === restored.tabs[1].activePane,
    ),
  ).toBe(true);
});
