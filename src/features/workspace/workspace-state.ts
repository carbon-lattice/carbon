import type { NotePath } from "@carbon-lattice/core";
import { isWithin, rebase } from "../../lib/paths";
import {
  Edge,
  LayoutNode,
  Pane,
  SplitDirection,
  findSplit,
  insertBeside,
  mapNode,
  normalSizes,
  noteOf,
  paneBeside,
  panesOf,
  pathTo,
  removeNode,
} from "./layout-tree";

/** A tab: one note, or several split side by side and one above another. */
export interface Tab {
  id: number;
  root: LayoutNode;
  /** The pane of the tab that keys and history act on, by its id. */
  activePane: number;
}

/**
 * The open notes: a row of tabs, each a layout of panes, as the tabs of a
 * terminal that splits. A note may be open in several panes and tabs: the
 * editors of one note share its text (`note-session.ts`), so they never
 * save over each other.
 */
export interface WorkspaceState {
  tabs: readonly Tab[];
  /** The tab shown, by its id; `null` only when there are no tabs. */
  activeTab: number | null;
  /** The id the next new tab, pane or split gets. */
  nextId: number;
}

/** Where `open` shows a note. */
export type OpenTarget =
  /**
   * The pane that shows it already, in this tab or another, else the
   * active pane, as the next step of its history.
   */
  | "here"
  /** The active pane, as the next step of its history, wherever else the note is. */
  | "pane"
  /** A new tab after the active one. */
  | "newTab"
  /**
   * The pane beside the active one in its tab, at its right, else at its
   * left; with no pane beside, a new one at its right.
   */
  | "beside"
  /** A new pane at the right of the active one, in its tab. */
  | "splitRight"
  /** A new pane below the active one, in its tab. */
  | "splitDown";

/** Where a dragged tab or pane is dropped. */
export type DropTarget =
  /** The row of tabs, before the tab at `index`: a tab of its own there. */
  | { index: number }
  /** Side `edge` of pane `pane`, in its tab: a new pane there. */
  | { pane: number; edge: Edge };

export type WorkspaceAction =
  | { type: "open"; path: NotePath; target: OpenTarget }
  | { type: "activateTab"; id: number }
  | { type: "closeTab"; id: number }
  /** Closes a pane; the last pane of a tab closes the tab. */
  | { type: "closePane"; id: number }
  | { type: "back" }
  | { type: "forward" }
  /** The user went to a pane: clicked or tabbed into it. */
  | { type: "focusPane"; id: number }
  /** The note of pane `id` in a new pane at its right, or below it. */
  | { type: "split"; id: number; direction: SplitDirection }
  /** A tab dragged to another place in the row, or into the panes of another. */
  | { type: "moveTab"; id: number; to: DropTarget }
  /** A pane dragged to the row of tabs, or beside another pane. */
  | { type: "movePane"; id: number; to: DropTarget }
  /** The line between the parts of a split was dragged. */
  | { type: "resize"; id: number; sizes: readonly number[] }
  /** A note or folder was renamed or moved. */
  | { type: "moved"; from: string; to: string }
  /** A note or folder was deleted. */
  | { type: "removed"; path: string }
  /** A saved layout takes the place of every tab. */
  | { type: "restore"; state: WorkspaceState };

/** A pane does not remember more notes than this. */
export const MAX_HISTORY = 50;

export function initialWorkspace(note: NotePath | null): WorkspaceState {
  if (note === null) return { tabs: [], activeTab: null, nextId: 1 };
  const pane: Pane = { kind: "pane", id: 1, history: [note], index: 0 };
  return {
    tabs: [{ id: 2, root: pane, activePane: pane.id }],
    activeTab: 2,
    nextId: 3,
  };
}

/** The tab shown. */
export function activeTabOf(state: WorkspaceState): Tab | undefined {
  return state.tabs.find((tab) => tab.id === state.activeTab);
}

/** The active pane of a tab. */
export function activePaneOf(tab: Tab): Pane {
  const panes = panesOf(tab.root);
  return panes.find((pane) => pane.id === tab.activePane) ?? panes[0];
}

export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case "open":
      return open(state, action.path, action.target);

    case "activateTab":
      return state.tabs.some((tab) => tab.id === action.id)
        ? { ...state, activeTab: action.id }
        : state;

    case "closeTab":
      return removeTab(state, action.id);

    case "closePane": {
      const tab = tabOfNode(state, action.id);
      return tab === undefined ? state : takePane(state, tab, action.id);
    }

    case "back":
    case "forward": {
      const tab = activeTabOf(state);
      if (tab === undefined) return state;
      const pane = activePaneOf(tab);
      const index = pane.index + (action.type === "back" ? -1 : 1);
      if (index < 0 || index >= pane.history.length) return state;
      return withNode(state, tab, { ...pane, index });
    }

    case "focusPane": {
      const tab = tabOfNode(state, action.id);
      if (
        tab === undefined ||
        (tab.activePane === action.id && state.activeTab === tab.id)
      ) {
        return state;
      }
      return withTab(
        { ...state, activeTab: tab.id },
        { ...tab, activePane: action.id },
      );
    }

    case "split": {
      const tab = tabOfNode(state, action.id);
      const pane = tab && panesOf(tab.root).find((p) => p.id === action.id);
      if (tab === undefined || pane === undefined) return state;
      return addPane(
        state,
        tab,
        pane.id,
        action.direction === "row" ? "right" : "bottom",
        [noteOf(pane)],
      );
    }

    case "moveTab":
      return moveTab(state, action.id, action.to);

    case "movePane":
      return movePane(state, action.id, action.to);

    case "resize": {
      const tab = tabOfNode(state, action.id);
      const split = tab && findSplit(tab.root, action.id);
      if (
        tab === undefined ||
        split === undefined ||
        action.sizes.length !== split.children.length ||
        action.sizes.some((size) => !(size > 0))
      ) {
        return state;
      }
      return withNode(state, tab, {
        ...split,
        sizes: normalSizes(action.sizes),
      });
    }

    case "moved":
      return rewrite(state, (note) =>
        isWithin(note, action.from)
          ? rebase(note, action.from, action.to)
          : note,
      );

    case "removed":
      return rewrite(state, (note) =>
        isWithin(note, action.path) ? null : note,
      );

    case "restore":
      return withIdsFrom(action.state, state.nextId);
  }
}

/**
 * `state` with every id moved up by `by`: put in place of tabs whose ids
 * are all below `by`, none of its panes is taken for one of theirs.
 */
function withIdsFrom(state: WorkspaceState, by: number): WorkspaceState {
  const moved = (node: LayoutNode): LayoutNode =>
    node.kind === "pane"
      ? { ...node, id: node.id + by }
      : { ...node, id: node.id + by, children: node.children.map(moved) };
  return {
    tabs: state.tabs.map((tab) => ({
      id: tab.id + by,
      root: moved(tab.root),
      activePane: tab.activePane + by,
    })),
    activeTab: state.activeTab === null ? null : state.activeTab + by,
    nextId: state.nextId + by,
  };
}

function open(
  state: WorkspaceState,
  path: NotePath,
  target: OpenTarget,
): WorkspaceState {
  const tab = activeTabOf(state);
  if (tab === undefined || target === "newTab") {
    return newTab(
      state,
      { kind: "pane", id: state.nextId, history: [path], index: 0 },
      1,
    );
  }
  const pane = activePaneOf(tab);
  switch (target) {
    case "here": {
      const shown = findShown(state, path);
      if (shown !== null) {
        return withTab(
          { ...state, activeTab: shown.tab.id },
          { ...shown.tab, activePane: shown.pane.id },
        );
      }
      return navigate(state, tab, pane, path);
    }
    case "pane":
      return navigate(state, tab, pane, path);
    case "splitRight":
      return addPane(state, tab, pane.id, "right", [path]);
    case "splitDown":
      return addPane(state, tab, pane.id, "bottom", [path]);
    case "beside": {
      const other = paneBeside(tab.root, pane.id);
      if (other === undefined)
        return addPane(state, tab, pane.id, "right", [path]);
      return navigate(state, { ...tab, activePane: other.id }, other, path);
    }
  }
}

/**
 * The pane that shows `path`: the active pane, else another of the active
 * tab, else the first of another tab; `null` if none does.
 */
function findShown(
  state: WorkspaceState,
  path: NotePath,
): { tab: Tab; pane: Pane } | null {
  const active = activeTabOf(state);
  const order = active
    ? [active, ...state.tabs.filter((tab) => tab !== active)]
    : state.tabs;
  for (const tab of order) {
    const panes = panesOf(tab.root);
    const first = tab === active ? activePaneOf(tab) : undefined;
    const pane = [...(first ? [first] : []), ...panes].find(
      (p) => noteOf(p) === path,
    );
    if (pane !== undefined) return { tab, pane };
  }
  return null;
}

/** Opens `path` in `pane` of `tab`, as the next step of its history; both become active. */
function navigate(
  state: WorkspaceState,
  tab: Tab,
  pane: Pane,
  path: NotePath,
): WorkspaceState {
  const next = { ...state, activeTab: tab.id };
  const focused = { ...tab, activePane: pane.id };
  if (noteOf(pane) === path) return withTab(next, focused);
  const history = [...pane.history.slice(0, pane.index + 1), path].slice(
    -MAX_HISTORY,
  );
  return withNode(next, focused, {
    ...pane,
    history,
    index: history.length - 1,
  });
}

/**
 * A new tab of `root`, after the active one, or before the tab at `at` of
 * the row; it is the active tab. `used` ids of `nextId` on are taken by
 * `root` already.
 */
function newTab(
  state: WorkspaceState,
  root: LayoutNode,
  used: number,
  at?: number,
  activePane?: number,
): WorkspaceState {
  const id = state.nextId + used;
  const tab: Tab = {
    id,
    root,
    activePane: activePane ?? panesOf(root)[0].id,
  };
  const after = state.tabs.findIndex((t) => t.id === state.activeTab) + 1;
  const index = Math.max(
    0,
    Math.min(at ?? (after > 0 ? after : state.tabs.length), state.tabs.length),
  );
  const tabs = [...state.tabs];
  tabs.splice(index, 0, tab);
  return { tabs, activeTab: id, nextId: id + 1 };
}

/**
 * A new pane at side `edge` of pane `target` of `tab`, with `history`,
 * showing its last note. The new pane and its tab are the active ones.
 */
function addPane(
  state: WorkspaceState,
  tab: Tab,
  target: number,
  edge: Edge,
  history: readonly NotePath[],
): WorkspaceState {
  const pane: Pane = {
    kind: "pane",
    id: state.nextId,
    history,
    index: history.length - 1,
  };
  const root = insertBeside(tab.root, target, pane, edge, state.nextId + 1);
  return withTab(
    { ...state, activeTab: tab.id, nextId: state.nextId + 2 },
    { ...tab, root, activePane: pane.id },
  );
}

function moveTab(
  state: WorkspaceState,
  id: number,
  to: DropTarget,
): WorkspaceState {
  const tab = state.tabs.find((t) => t.id === id);
  if (tab === undefined) return state;
  if ("index" in to) {
    const at = state.tabs.indexOf(tab);
    const tabs = state.tabs.filter((t) => t !== tab);
    const place = to.index > at ? to.index - 1 : to.index;
    tabs.splice(Math.max(0, Math.min(place, tabs.length)), 0, tab);
    return { ...state, tabs, activeTab: id };
  }
  // Its panes go beside a pane of another tab, its active pane active.
  const target = tabOfNode(state, to.pane);
  if (target === undefined || target.id === id) return state;
  const root = insertBeside(
    target.root,
    to.pane,
    tab.root,
    to.edge,
    state.nextId,
  );
  const merged = withTab(
    { ...state, activeTab: target.id, nextId: state.nextId + 1 },
    { ...target, root, activePane: tab.activePane },
  );
  return {
    ...merged,
    tabs: merged.tabs.filter((t) => t.id !== id),
  };
}

function movePane(
  state: WorkspaceState,
  id: number,
  to: DropTarget,
): WorkspaceState {
  const source = tabOfNode(state, id);
  const pane = source && panesOf(source.root).find((p) => p.id === id);
  if (source === undefined || pane === undefined) return state;

  if ("index" in to) {
    // A tab of its own, at that place in the row. Made first, so the place
    // counts the tabs as they were, then the pane leaves its old tab.
    const made = newTab(state, pane, 0, to.index, pane.id);
    const left = takePane(
      made,
      made.tabs.find((t) => t.id === source.id) ?? source,
      id,
    );
    return { ...left, activeTab: made.activeTab };
  }

  if (to.pane === id) return state;
  if (tabOfNode(state, to.pane) === undefined) return state;
  // Taken out first: its split may go with it. The pane it goes beside
  // stays, so its tab is there still.
  const left = takePane(state, source, id);
  const target = tabOfNode(left, to.pane);
  if (target === undefined) return state;
  const root = insertBeside(target.root, to.pane, pane, to.edge, left.nextId);
  return withTab(
    { ...left, activeTab: target.id, nextId: left.nextId + 1 },
    { ...target, root, activePane: id },
  );
}

/** The tab that holds node `id`, a pane or a split. */
function tabOfNode(state: WorkspaceState, id: number): Tab | undefined {
  return state.tabs.find((tab) => pathTo(tab.root, id) !== null);
}

/** The state with a tab replaced, by its id. */
function withTab(state: WorkspaceState, tab: Tab): WorkspaceState {
  return {
    ...state,
    tabs: state.tabs.map((t) => (t.id === tab.id ? tab : t)),
  };
}

/** The state with a node of `tab` replaced, by its id. */
function withNode(
  state: WorkspaceState,
  tab: Tab,
  node: LayoutNode,
): WorkspaceState {
  return withTab(state, {
    ...tab,
    root: mapNode(tab.root, node.id, () => node),
  });
}

/**
 * The state without pane `id` of `tab`. A tab left without panes goes;
 * if the pane was the active one, the pane that takes its place in
 * reading order is active then.
 */
function takePane(state: WorkspaceState, tab: Tab, id: number): WorkspaceState {
  const root = removeNode(tab.root, id);
  if (root === null) return removeTab(state, tab.id);
  if (tab.activePane !== id) return withTab(state, { ...tab, root });
  const before = panesOf(tab.root);
  const after = panesOf(root);
  const at = before.findIndex((p) => p.id === id);
  return withTab(state, {
    ...tab,
    root,
    activePane: after[Math.min(at, after.length - 1)].id,
  });
}

/**
 * The state without tab `id`. If it was shown, the tab that takes its
 * place is shown, else the one before.
 */
function removeTab(state: WorkspaceState, id: number): WorkspaceState {
  const at = state.tabs.findIndex((tab) => tab.id === id);
  if (at === -1) return state;
  const tabs = state.tabs.filter((tab) => tab.id !== id);
  if (state.activeTab !== id) return { ...state, tabs };
  const next = tabs[at] ?? tabs[at - 1];
  return { ...state, tabs, activeTab: next?.id ?? null };
}

/**
 * Applies `change` to every note in every history; `null` drops the note.
 * A pane whose current note is dropped shows the one before it, and a pane
 * left without notes is closed, as is a tab left without panes.
 */
function rewrite(
  state: WorkspaceState,
  change: (note: NotePath) => NotePath | null,
): WorkspaceState {
  let next = state;
  for (const tab of state.tabs) {
    for (const pane of panesOf(tab.root)) {
      let changed = false;
      const history: NotePath[] = [];
      let index = 0;
      pane.history.forEach((note, i) => {
        const moved = change(note);
        if (moved !== note) changed = true;
        // Going back must never land on the note it started from.
        if (moved !== null && history[history.length - 1] !== moved) {
          history.push(moved);
        }
        if (i === pane.index) index = Math.max(0, history.length - 1);
      });
      if (!changed) continue;
      const current = next.tabs.find((t) => t.id === tab.id);
      if (current === undefined) continue;
      next =
        history.length === 0
          ? takePane(next, current, pane.id)
          : withNode(next, current, { ...pane, history, index });
    }
  }
  return next;
}
