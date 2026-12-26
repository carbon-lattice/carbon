import type { NotePath } from "@carbon-lattice/core";
import { isRecord } from "../../../lib/guards";
import { mapNode, noteOf, panesOf } from "../layout-tree";
import { parseWorkspace } from "../workspace-parse";
import { workspaceReducer, type WorkspaceState } from "../workspace-state";

/** A side panel as a layout keeps it. */
export interface PanelLayout {
  open: boolean;
  /** Its width, as a share of the window width. */
  width: number;
  /** What it shows, by a name only the shell knows. */
  view: string;
}

/** The panels around the notes as a layout keeps them. */
export interface PanelsLayout {
  toolbar: boolean;
  left: PanelLayout;
  right: PanelLayout;
}

/** The tabs with their panes, and the panels, kept under a name. */
export interface SavedLayout {
  id: string;
  name: string;
  workspace: WorkspaceState;
  panels: PanelsLayout;
}

/**
 * `layouts` with the layout `name` of `workspace` and `panels`: in place of
 * the one of that name, else at the end with the id `id`. The panes keep
 * the note they show, not those they showed before.
 */
export function withLayout(
  layouts: readonly SavedLayout[],
  id: string,
  name: string,
  workspace: WorkspaceState,
  panels: PanelsLayout,
): SavedLayout[] {
  const old = layouts.find((layout) => layout.name === name);
  const saved: SavedLayout = {
    id: old?.id ?? id,
    name,
    workspace: withoutHistory(workspace),
    panels,
  };
  return old === undefined
    ? [...layouts, saved]
    : layouts.map((layout) => (layout === old ? saved : layout));
}

function withoutHistory(state: WorkspaceState): WorkspaceState {
  return {
    ...state,
    tabs: state.tabs.map((tab) => ({
      ...tab,
      root: panesOf(tab.root).reduce(
        (root, pane) =>
          mapNode(root, pane.id, () => ({
            ...pane,
            history: [noteOf(pane)],
            index: 0,
          })),
        tab.root,
      ),
    })),
  };
}

/** `layouts` after the note or folder `from` was moved to `to`. */
export function withMoved(
  layouts: readonly SavedLayout[],
  from: string,
  to: string,
): SavedLayout[] {
  return layouts.map((layout) => ({
    ...layout,
    workspace: workspaceReducer(layout.workspace, { type: "moved", from, to }),
  }));
}

/** `state` without the notes that are not in `existing`, nor their panes. */
export function onlyExisting(
  state: WorkspaceState,
  existing: ReadonlySet<NotePath>,
): WorkspaceState {
  const notes = new Set(
    state.tabs.flatMap((tab) => panesOf(tab.root).flatMap((p) => p.history)),
  );
  let next = state;
  for (const path of notes) {
    if (!existing.has(path)) {
      next = workspaceReducer(next, { type: "removed", path });
    }
  }
  return next;
}

/** The layouts read back from storage; the damaged ones are left out. */
export function parseLayouts(value: unknown): SavedLayout[] {
  if (!Array.isArray(value)) return [];
  const layouts: SavedLayout[] = [];
  for (const raw of value as unknown[]) {
    if (!isRecord(raw) || !isRecord(raw.panels)) continue;
    const { id, name } = raw;
    const { toolbar } = raw.panels;
    const workspace = parseWorkspace(raw.workspace);
    const left = parsePanel(raw.panels.left);
    const right = parsePanel(raw.panels.right);
    if (
      typeof id !== "string" ||
      typeof name !== "string" ||
      typeof toolbar !== "boolean" ||
      workspace === null ||
      left === null ||
      right === null
    ) {
      continue;
    }
    layouts.push({ id, name, workspace, panels: { toolbar, left, right } });
  }
  return layouts;
}

function parsePanel(value: unknown): PanelLayout | null {
  if (!isRecord(value)) return null;
  const { open, width, view } = value;
  return typeof open === "boolean" &&
    typeof width === "number" &&
    width > 0 &&
    width <= 1 &&
    typeof view === "string"
    ? { open, width, view }
    : null;
}
