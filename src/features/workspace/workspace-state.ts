import type { NotePath } from "@carbon/core";
import { isWithin, rebase } from "../vault/paths";

/**
 * One tab: the notes it has shown, oldest first, and which of them it shows
 * now. Going back and forward moves `index`; opening a note from the middle
 * of the history drops what was ahead, like a browser tab.
 */
export interface Tab {
  id: number;
  history: readonly NotePath[];
  index: number;
}

/** A pane: a row of tabs and the note of one of them. */
export interface Pane {
  kind: "pane";
  /** Stays while the pane does, wherever the layout moves it. */
  id: number;
  tabs: readonly Tab[];
  /** The tab that is shown; `null` only when there are no tabs. */
  activeId: number | null;
}

/**
 * How a split lays out its parts: `row` side by side, left to right;
 * `column` one above another, top to bottom.
 */
export type SplitDirection = "row" | "column";

/**
 * Two or more parts of the note area side by side or one above another,
 * each a pane or a split the other way: a split never holds one of its
 * own direction, which would be the same as its parts in it.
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

/** A side of a pane, where a tab dropped on it makes a new pane. */
export type Edge = "left" | "right" | "top" | "bottom";

/**
 * The open notes: panes split side by side and one above another, as
 * deep as the user likes. A note may be open in several panes, and in
 * several tabs of one: the editors of one note share its text
 * (`note-sessions.ts`), so they never save over each other.
 */
export interface WorkspaceState {
  /** Only a lone pane may have no tabs. */
  root: LayoutNode;
  /** The id of the pane that keys, history and the rest of the app act on. */
  activePane: number;
  /** The id the next new tab, pane or split gets. */
  nextId: number;
}

/** Where `open` shows a note. */
export type OpenTarget =
  /** The active tab, as the next step of its history. */
  | "here"
  /** A new tab after the active one, even if a tab of the pane has it. */
  | "newTab"
  /**
   * The pane beside the active one, at its right, else at its left; with
   * no pane beside, a new one at its right.
   */
  | "beside"
  /** A new pane at the right of the active one. */
  | "splitRight"
  /** A new pane below the active one. */
  | "splitDown";

/** Where a tab is moved: into a pane's row of tabs, or to a side of a pane. */
export type TabDrop =
  /** Into the row of tabs of `pane`, before the tab at `index` (the end without). */
  | { pane: number; index?: number }
  /** A new pane at side `edge` of `pane`. */
  | { pane: number; edge: Edge };

export type WorkspaceAction =
  | { type: "open"; path: NotePath; target: OpenTarget }
  | { type: "activate"; id: number }
  | { type: "close"; id: number }
  | { type: "back" }
  | { type: "forward" }
  /** The user went to a pane, by its id: clicked or tabbed into it. */
  | { type: "focusPane"; id: number }
  /** The note of tab `id` in a new pane at the right of, or below, its own. */
  | { type: "split"; id: number; direction: SplitDirection }
  /** A tab dragged elsewhere. */
  | { type: "moveTab"; id: number; to: TabDrop }
  /** The line between the parts of a split was dragged. */
  | { type: "resize"; id: number; sizes: readonly number[] }
  /** A note or folder was renamed or moved. */
  | { type: "moved"; from: string; to: string }
  /** A note or folder was deleted. */
  | { type: "removed"; path: string };

/** A tab does not remember more notes than this. */
const MAX_HISTORY = 50;

export function initialWorkspace(note: NotePath | null): WorkspaceState {
  const pane: Pane =
    note === null
      ? { kind: "pane", id: 0, tabs: [], activeId: null }
      : {
          kind: "pane",
          id: 0,
          tabs: [{ id: 1, history: [note], index: 0 }],
          activeId: 1,
        };
  return { root: pane, activePane: 0, nextId: 2 };
}

/** The note a tab shows. */
export function noteOf(tab: Tab): NotePath {
  return tab.history[tab.index];
}

/** The tab a pane shows. */
export function shownTab(pane: Pane): Tab | undefined {
  return pane.tabs.find((tab) => tab.id === pane.activeId);
}

/** Every pane, in reading order: left to right, top to bottom. */
export function panesOf(node: LayoutNode): Pane[] {
  return node.kind === "pane" ? [node] : node.children.flatMap(panesOf);
}

/** The active pane. */
export function activePaneOf(state: WorkspaceState): Pane {
  const panes = panesOf(state.root);
  return panes.find((pane) => pane.id === state.activePane) ?? panes[0];
}

/** The tab of the active pane. */
export function activeTab(state: WorkspaceState): Tab | undefined {
  return shownTab(activePaneOf(state));
}

export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case "open":
      return open(state, action.path, action.target);

    case "activate": {
      const pane = paneOfTab(state.root, action.id);
      if (pane === undefined) return state;
      return withPane(
        { ...state, activePane: pane.id },
        {
          ...pane,
          activeId: action.id,
        },
      );
    }

    case "close": {
      const pane = paneOfTab(state.root, action.id);
      if (pane === undefined) return state;
      return withPane(
        state,
        withTabs(
          pane,
          pane.tabs.filter((tab) => tab.id !== action.id),
        ),
      );
    }

    case "back":
    case "forward": {
      const active = activeTab(state);
      if (active === undefined) return state;
      const index = active.index + (action.type === "back" ? -1 : 1);
      if (index < 0 || index >= active.history.length) return state;
      return replaceTab(state, activePaneOf(state), { ...active, index });
    }

    case "focusPane":
      return action.id !== state.activePane &&
        panesOf(state.root).some((pane) => pane.id === action.id)
        ? { ...state, activePane: action.id }
        : state;

    case "split": {
      const pane = paneOfTab(state.root, action.id);
      const tab = pane?.tabs.find((t) => t.id === action.id);
      if (pane === undefined || tab === undefined) return state;
      const edge = action.direction === "row" ? "right" : "bottom";
      return addPane(state, pane.id, edge, [noteOf(tab)]);
    }

    case "moveTab":
      return moveTab(state, action.id, action.to);

    case "resize": {
      const split = findSplit(state.root, action.id);
      if (
        split === undefined ||
        action.sizes.length !== split.children.length ||
        action.sizes.some((size) => !(size > 0))
      ) {
        return state;
      }
      return {
        ...state,
        root: mapNode(state.root, split.id, () => ({
          ...split,
          sizes: normalSizes(action.sizes),
        })),
      };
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
  }
}

function open(
  state: WorkspaceState,
  path: NotePath,
  target: OpenTarget,
): WorkspaceState {
  const pane = activePaneOf(state);
  switch (target) {
    case "here": {
      // Shown already in a tab of the pane: that tab is the one to show.
      const tab = pane.tabs.find((t) => noteOf(t) === path);
      if (tab !== undefined) {
        return workspaceReducer(state, { type: "activate", id: tab.id });
      }
      return openInPane(state, pane, path, false);
    }
    case "newTab":
      return openInPane(state, pane, path, true);
    case "splitRight":
      return addPane(state, pane.id, "right", [path]);
    case "splitDown":
      return addPane(state, pane.id, "bottom", [path]);
    case "beside": {
      const other = paneBeside(state.root, pane.id);
      if (other === undefined) return addPane(state, pane.id, "right", [path]);
      // Shown there already: its tab. Else the note takes the place of its
      // shown note, as a step of that tab's history.
      const next = { ...state, activePane: other.id };
      const tab = other.tabs.find((t) => noteOf(t) === path);
      return tab !== undefined
        ? workspaceReducer(next, { type: "activate", id: tab.id })
        : openInPane(next, other, path, false);
    }
  }
}

/** Opens `path` in `pane`, which becomes the active pane. */
function openInPane(
  state: WorkspaceState,
  pane: Pane,
  path: NotePath,
  newTab: boolean,
): WorkspaceState {
  const active = shownTab(pane);
  const next = { ...state, activePane: pane.id };
  if (newTab || active === undefined) {
    const tab = { id: state.nextId, history: [path], index: 0 };
    const at = active ? pane.tabs.indexOf(active) + 1 : pane.tabs.length;
    return withPane(
      { ...next, nextId: state.nextId + 1 },
      {
        ...pane,
        tabs: [...pane.tabs.slice(0, at), tab, ...pane.tabs.slice(at)],
        activeId: tab.id,
      },
    );
  }
  const history = [...active.history.slice(0, active.index + 1), path].slice(
    -MAX_HISTORY,
  );
  return replaceTab(next, pane, {
    ...active,
    history,
    index: history.length - 1,
  });
}

/**
 * A new pane at side `edge` of pane `target`, with one tab of `history`
 * that shows its last note. The new pane is the active one.
 */
function addPane(
  state: WorkspaceState,
  target: number,
  edge: Edge,
  history: readonly NotePath[],
  tabId?: number,
): WorkspaceState {
  let nextId = state.nextId;
  const tab: Tab = {
    id: tabId ?? nextId++,
    history,
    index: history.length - 1,
  };
  const pane: Pane = {
    kind: "pane",
    id: nextId++,
    tabs: [tab],
    activeId: tab.id,
  };
  const splitId = nextId++;
  return {
    root: insertBeside(state.root, target, pane, edge, splitId),
    activePane: pane.id,
    nextId,
  };
}

function moveTab(
  state: WorkspaceState,
  id: number,
  to: TabDrop,
): WorkspaceState {
  const from = paneOfTab(state.root, id);
  const tab = from?.tabs.find((t) => t.id === id);
  const target = panesOf(state.root).find((pane) => pane.id === to.pane);
  if (from === undefined || tab === undefined || target === undefined) {
    return state;
  }

  if ("edge" in to) {
    // The only tab of a pane beside itself: the same as it was.
    if (from.id === target.id && from.tabs.length === 1) return state;
    // Taken out first: the pane it leaves may go, and its split with it.
    const left = withPane(
      state,
      withTabs(
        from,
        from.tabs.filter((t) => t !== tab),
      ),
    );
    return addPane(left, target.id, to.edge, tab.history, tab.id);
  }

  const index = to.index ?? target.tabs.length;
  if (from.id === target.id) {
    // A new place in its own row of tabs.
    const at = from.tabs.indexOf(tab);
    const tabs = from.tabs.filter((t) => t !== tab);
    const place = index > at ? index - 1 : index;
    tabs.splice(Math.max(0, Math.min(place, tabs.length)), 0, tab);
    return withPane(
      { ...state, activePane: from.id },
      { ...from, tabs, activeId: tab.id },
    );
  }
  const tabs = [...target.tabs];
  tabs.splice(Math.max(0, Math.min(index, tabs.length)), 0, tab);
  const moved = withPane(
    { ...state, activePane: target.id },
    { ...target, tabs, activeId: tab.id },
  );
  const source = panesOf(moved.root).find((pane) => pane.id === from.id);
  if (source === undefined) return moved;
  const next = withPane(
    moved,
    withTabs(
      source,
      source.tabs.filter((t) => t.id !== id),
    ),
  );
  return { ...next, activePane: target.id };
}

/**
 * The pane beside pane `id`: at its right, the nearest one there, else
 * at its left; `undefined` if no pane stands beside it.
 */
function paneBeside(root: LayoutNode, id: number): Pane | undefined {
  const path = pathTo(root, id);
  if (path === null) return undefined;
  for (const after of [true, false]) {
    for (let depth = path.length - 1; depth >= 0; depth--) {
      const { split, index } = path[depth];
      if (split.direction !== "row") continue;
      const next = index + (after ? 1 : -1);
      const node = split.children[next];
      if (node === undefined) continue;
      const panes = panesOf(node);
      return after ? panes[0] : panes[panes.length - 1];
    }
  }
  return undefined;
}

/** The splits from the root down to node `id`, with the place taken in each. */
function pathTo(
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

function paneOfTab(root: LayoutNode, id: number): Pane | undefined {
  return panesOf(root).find((pane) => pane.tabs.some((t) => t.id === id));
}

function findSplit(node: LayoutNode, id: number): Split | undefined {
  if (node.kind === "pane") return undefined;
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findSplit(child, id);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The layout with node `id` replaced by what `change` makes of it. */
function mapNode(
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
 * Puts `pane` at side `edge` of node `target`. In a split of that
 * direction it becomes a part of it beside the target, taking half the
 * target's room; else the target becomes a new split, `splitId`, of the
 * two.
 */
function insertBeside(
  root: LayoutNode,
  target: number,
  pane: Pane,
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
    children.splice(at, 0, pane);
    const sizes = split.sizes.map((size, i) => (i === index ? half : size));
    sizes.splice(at, 0, half);
    return mapNode(root, split.id, () => ({ ...split, children, sizes }));
  }
  return mapNode(root, target, (node) => ({
    kind: "split",
    id: splitId,
    direction,
    children: before ? [pane, node] : [node, pane],
    sizes: [0.5, 0.5],
  }));
}

/** Sizes that add up to 1, in the same proportions. */
function normalSizes(sizes: readonly number[]): number[] {
  const total = sizes.reduce((sum, size) => sum + size, 0);
  return sizes.map((size) => size / total);
}

/**
 * The layout without pane `id`. A split left with one part is replaced by
 * that part; one left inside a split of its own direction gives its parts
 * to it, in its room.
 */
function removeNode(node: LayoutNode, id: number): LayoutNode | null {
  if (node.id === id) return null;
  if (node.kind === "pane") return node;
  const children: LayoutNode[] = [];
  const sizes: number[] = [];
  let changed = false;
  node.children.forEach((child, i) => {
    const next = removeNode(child, id);
    if (next !== child) changed = true;
    if (next === null) return;
    if (next.kind === "split" && next.direction === node.direction) {
      // Flattened into this split, each part in its share of the room.
      next.children.forEach((part, j) => {
        children.push(part);
        sizes.push(node.sizes[i] * next.sizes[j]);
      });
    } else {
      children.push(next);
      sizes.push(node.sizes[i]);
    }
  });
  if (!changed) return node;
  if (children.length === 0) return null;
  if (children.length === 1) return children[0];
  return { ...node, children, sizes: normalSizes(sizes) };
}

function replaceTab(
  state: WorkspaceState,
  pane: Pane,
  tab: Tab,
): WorkspaceState {
  return withPane(state, {
    ...pane,
    tabs: pane.tabs.map((other) => (other.id === tab.id ? tab : other)),
  });
}

/**
 * The state with a pane replaced, by its id. A pane left without tabs
 * goes away, unless it is the only one; if it was the active one, the
 * pane that takes its place in reading order is active then.
 */
function withPane(state: WorkspaceState, pane: Pane): WorkspaceState {
  if (pane.tabs.length > 0 || state.root.kind === "pane") {
    return { ...state, root: mapNode(state.root, pane.id, () => pane) };
  }
  const before = panesOf(state.root);
  const root = removeNode(state.root, pane.id) ?? state.root;
  if (state.activePane !== pane.id) return { ...state, root };
  const after = panesOf(root);
  const at = before.findIndex((p) => p.id === pane.id);
  return {
    ...state,
    root,
    activePane: after[Math.min(at, after.length - 1)].id,
  };
}

/**
 * The pane with another list of tabs. If its shown tab is no longer in it,
 * the tab that took its place is shown, else the one before.
 */
function withTabs(pane: Pane, tabs: readonly Tab[]): Pane {
  if (tabs.some((tab) => tab.id === pane.activeId)) return { ...pane, tabs };
  const was = pane.tabs.findIndex((tab) => tab.id === pane.activeId);
  const before = pane.tabs.slice(0, was).filter((tab) => tabs.includes(tab));
  const next = tabs[before.length] ?? tabs[before.length - 1];
  return { ...pane, tabs, activeId: next?.id ?? null };
}

/**
 * Applies `change` to every note in every history; `null` drops the note.
 * A tab whose current note is dropped shows the one before it, and a tab
 * left without notes is closed, as is a pane left without tabs.
 */
function rewrite(
  state: WorkspaceState,
  change: (note: NotePath) => NotePath | null,
): WorkspaceState {
  let next = state;
  for (const pane of panesOf(state.root)) {
    let changed = false;
    const tabs: Tab[] = [];
    for (const tab of pane.tabs) {
      const history: NotePath[] = [];
      let index = 0;
      tab.history.forEach((note, i) => {
        const moved = change(note);
        if (moved !== note) changed = true;
        // Going back must never land on the note it started from.
        if (moved !== null && history[history.length - 1] !== moved) {
          history.push(moved);
        }
        if (i === tab.index) index = Math.max(0, history.length - 1);
      });
      if (history.length > 0) tabs.push({ ...tab, history, index });
    }
    if (changed) next = withPane(next, withTabs(pane, tabs));
  }
  return next;
}

/**
 * The workspace read back from what `JSON.stringify` made of it, or
 * `null` if it is not one: saved by an older version, or damaged.
 */
export function parseWorkspace(value: unknown): WorkspaceState | null {
  if (!isRecord(value)) return null;
  const { root, activePane, nextId } = value;
  if (typeof activePane !== "number" || typeof nextId !== "number") {
    return null;
  }
  const ids = new Set<number>();
  const node = parseNode(root, ids, 0);
  if (node === null || [...ids].some((id) => id >= nextId)) return null;
  const panes = panesOf(node);
  if (panes.length > 1 && panes.some((pane) => pane.tabs.length === 0)) {
    return null;
  }
  return {
    root: node,
    activePane: panes.some((pane) => pane.id === activePane)
      ? activePane
      : panes[0].id,
    nextId,
  };
}

function parseNode(
  value: unknown,
  ids: Set<number>,
  depth: number,
): LayoutNode | null {
  if (!isRecord(value) || depth > 32 || !isFreshId(value.id, ids)) {
    return null;
  }
  if (value.kind === "pane") {
    if (!Array.isArray(value.tabs)) return null;
    const tabs: Tab[] = [];
    for (const raw of value.tabs as unknown[]) {
      const tab = parseTab(raw, ids);
      if (tab === null) return null;
      tabs.push(tab);
    }
    const activeId = tabs.some((tab) => tab.id === value.activeId)
      ? (value.activeId as number)
      : (tabs[0]?.id ?? null);
    return { kind: "pane", id: value.id as number, tabs, activeId };
  }
  if (value.kind !== "split") return null;
  const { direction, children, sizes } = value;
  if (
    (direction !== "row" && direction !== "column") ||
    !Array.isArray(children) ||
    !Array.isArray(sizes) ||
    children.length < 2 ||
    sizes.length !== children.length ||
    sizes.some((size) => typeof size !== "number" || !(size > 0))
  ) {
    return null;
  }
  const parts: LayoutNode[] = [];
  for (const child of children as unknown[]) {
    const part = parseNode(child, ids, depth + 1);
    if (
      part === null ||
      (part.kind === "split" && part.direction === direction)
    ) {
      return null;
    }
    parts.push(part);
  }
  return {
    kind: "split",
    id: value.id as number,
    direction,
    children: parts,
    sizes: normalSizes(sizes as number[]),
  };
}

function parseTab(value: unknown, ids: Set<number>): Tab | null {
  if (!isRecord(value) || !isFreshId(value.id, ids)) return null;
  const { history, index } = value;
  if (
    !Array.isArray(history) ||
    history.length === 0 ||
    history.some((note) => typeof note !== "string" || note === "") ||
    typeof index !== "number" ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= history.length
  ) {
    return null;
  }
  return {
    id: value.id as number,
    history: (history as string[]).slice(-MAX_HISTORY),
    index: Math.max(0, index - Math.max(0, history.length - MAX_HISTORY)),
  };
}

/** Whether `id` is a whole number not met yet; it is noted as met. */
function isFreshId(id: unknown, ids: Set<number>): boolean {
  if (typeof id !== "number" || !Number.isInteger(id) || id < 0) return false;
  if (ids.has(id)) return false;
  ids.add(id);
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
