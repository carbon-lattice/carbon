/*
 * The workspace read back from storage: checked part by part, so a
 * damaged or older value gives no workspace rather than a broken one.
 */
import { MAX_HISTORY, Tab, WorkspaceState } from "./workspace-state";
import { LayoutNode, normalSizes, panesOf } from "./layout-tree";

/**
 * The workspace read back from what `JSON.stringify` made of it, or
 * `null` if it is not one: saved by an older version, or damaged.
 */
export function parseWorkspace(value: unknown): WorkspaceState | null {
  if (!isRecord(value) || !Array.isArray(value.tabs)) return null;
  const { activeTab, nextId } = value;
  if (typeof nextId !== "number") return null;
  const ids = new Set<number>();
  const tabs: Tab[] = [];
  for (const raw of value.tabs as unknown[]) {
    if (!isRecord(raw) || !isFreshId(raw.id, ids)) return null;
    const root = parseNode(raw.root, ids, 0);
    if (root === null) return null;
    const panes = panesOf(root);
    tabs.push({
      id: raw.id as number,
      root,
      activePane: panes.some((pane) => pane.id === raw.activePane)
        ? (raw.activePane as number)
        : panes[0].id,
    });
  }
  if ([...ids].some((id) => id >= nextId)) return null;
  return {
    tabs,
    activeTab: tabs.some((tab) => tab.id === activeTab)
      ? (activeTab as number)
      : (tabs[0]?.id ?? null),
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
    const dropped = Math.max(0, history.length - MAX_HISTORY);
    return {
      kind: "pane",
      id: value.id as number,
      history: (history as string[]).slice(dropped),
      index: Math.max(0, index - dropped),
    };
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
