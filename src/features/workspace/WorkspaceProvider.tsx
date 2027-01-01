import type { NotePath, Vault } from "@carbon/core";
import { leaveHome } from "../home/home";
import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAppSettings } from "../settings/app-settings";
import { findNode } from "../../lib/paths";
import {
  WorkspaceContext,
  type LayoutInfo,
  type PaneInfo,
  type Reveal,
  type TabInfo,
  type Workspace,
} from "./workspace";
import {
  activePaneOf,
  initialWorkspace,
  workspaceReducer,
  type WorkspaceState,
} from "./workspace-state";
import { noteOf, panesOf, type LayoutNode, type Pane } from "./layout-tree";
import { loadWorkspace, saveWorkspace } from "./workspace-store";
import { moveInLayouts } from "./layouts/layout-store";
import { moveUncheckedNotes } from "../spelling/spelling-options";
import { log } from "../log/log";
import { useBeforeUpdate } from "../updates/update-state";

interface WorkspaceProviderProps {
  vault: Vault;
  /** The note to start with: the one that was shown last time. */
  initial: NotePath | null;
  children: ReactNode;
}

/** How long the layout waits before it is remembered, as a line is dragged. */
const SAVE_DELAY_MS = 300;

/**
 * Keeps the tabs and panes of one vault, and remembers them for the next
 * start (`workspace-store.ts`), and the shown note in the app settings.
 * Mount it with `key={vault.root}`, so each vault starts fresh.
 */
export function WorkspaceProvider({
  vault,
  initial,
  children,
}: WorkspaceProviderProps) {
  const { setLastOpenedNote, moveNotes } = useAppSettings();
  // Only the value at mount counts: later it follows what is saved here.
  const [first] = useState<WorkspaceState>(
    () => loadWorkspace(vault.root) ?? initialWorkspace(initial),
  );
  const [state, dispatch] = useReducer(workspaceReducer, first);

  const tabs = useMemo<TabInfo[]>(
    () =>
      state.tabs.map((tab) => ({
        id: tab.id,
        path: noteOf(activePaneOf(tab)),
        pane: activePaneOf(tab).id,
        notes: panesOf(tab.root).map(noteOf),
      })),
    [state.tabs],
  );
  const { tabs: stateTabs, activeTab } = state;
  const { panes, layout, activePaneId } = useMemo(() => {
    const tab = stateTabs.find((t) => t.id === activeTab);
    if (tab === undefined) {
      return { panes: [], layout: null, activePaneId: null };
    }
    const infos = new Map<Pane, PaneInfo>();
    for (const pane of panesOf(tab.root)) infos.set(pane, paneInfo(pane));
    return {
      panes: [...infos.values()],
      layout: layoutInfo(tab.root, infos),
      activePaneId: activePaneOf(tab).id,
    };
  }, [stateTabs, activeTab]);
  const active = panes.find((pane) => pane.id === activePaneId) ?? null;
  const path = active?.path ?? null;

  useEffect(() => {
    void setLastOpenedNote(vault.root, path);
  }, [vault, path, setLastOpenedNote]);

  useEffect(() => {
    const timer = setTimeout(
      () => saveWorkspace(vault.root, state),
      SAVE_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [vault, state]);

  useEffect(() => {
    const notes = new Set(
      first.tabs.flatMap((t) => panesOf(t.root).flatMap((p) => p.history)),
    );
    if (notes.size === 0) return;
    let cancelled = false;
    // The remembered notes may have been deleted while the app was closed.
    vault.tree().then(
      (tree) => {
        if (cancelled) return;
        for (const note of notes) {
          const node = findNode(tree, note);
          if (!node || node.kind === "folder") {
            dispatch({ type: "removed", path: note });
          }
        }
      },
      (reason: unknown) =>
        log.warn("Could not check the notes opened last", reason),
    );
    // A note deleted by another program while it is shown is handled by its
    // editor, which knows whether there are unsaved edits to rescue.
    return () => {
      cancelled = true;
    };
  }, [vault, first]);

  const [reveal, setReveal] = useState<Reveal | null>(null);
  const nextReveal = useRef(1);

  /** How the mounted editors write their unsaved edits. */
  const flushers = useRef(new Set<() => Promise<void>>());

  // These never change, so effects that use them do not run again when the
  // tabs change.
  const actions = useMemo<
    Omit<
      Workspace,
      | "path"
      | "canGoBack"
      | "canGoForward"
      | "tabs"
      | "activeTabId"
      | "layout"
      | "panes"
      | "activePaneId"
      | "reveal"
      | "state"
    >
  >(
    () => ({
      open: (note, options) => {
        leaveHome();
        const at = options?.at;
        setReveal(
          at === undefined
            ? null
            : { path: note, at, id: nextReveal.current++ },
        );
        dispatch({
          type: "open",
          path: note,
          target: options?.target ?? "here",
        });
      },
      activateTab: (id) => {
        leaveHome();
        setReveal(null);
        dispatch({ type: "activateTab", id });
      },
      closeTab: (id) => {
        setReveal(null);
        dispatch({ type: "closeTab", id });
      },
      closePane: (id) => {
        setReveal(null);
        dispatch({ type: "closePane", id });
      },
      back: () => {
        leaveHome();
        setReveal(null);
        dispatch({ type: "back" });
      },
      forward: () => {
        leaveHome();
        setReveal(null);
        dispatch({ type: "forward" });
      },
      focusPane: (id) => dispatch({ type: "focusPane", id }),
      split: (id, direction) => {
        setReveal(null);
        dispatch({ type: "split", id, direction });
      },
      moveTab: (id, to) => {
        setReveal(null);
        dispatch({ type: "moveTab", id, to });
      },
      movePane: (id, to) => {
        setReveal(null);
        dispatch({ type: "movePane", id, to });
      },
      resizeSplit: (id, sizes) => dispatch({ type: "resize", id, sizes }),
      restore: (saved) => {
        leaveHome();
        setReveal(null);
        dispatch({ type: "restore", state: saved });
      },
      moved: (from, to) => {
        dispatch({ type: "moved", from, to });
        moveInLayouts(vault.root, from, to);
        moveUncheckedNotes(from, to);
        // The recent notes follow too, also the ones not open now.
        void moveNotes(vault.root, from, to);
      },
      removed: (removed) => dispatch({ type: "removed", path: removed }),
      onFlush: (flush) => {
        flushers.current.add(flush);
        return () => {
          flushers.current.delete(flush);
        };
      },
      flush: async () => {
        await Promise.all([...flushers.current].map((flush) => flush()));
      },
    }),
    [vault, moveNotes],
  );

  // An update closes the app: the edits not saved yet are written first.
  useBeforeUpdate(actions.flush);

  const workspace = useMemo<Workspace>(
    () => ({
      ...actions,
      state,
      path,
      canGoBack: active?.canGoBack ?? false,
      canGoForward: active?.canGoForward ?? false,
      tabs,
      activeTabId: state.activeTab,
      layout,
      panes,
      activePaneId,
      // For the editor of the active pane, which `open` shows the note in.
      reveal: reveal !== null && path === reveal.path ? reveal : null,
    }),
    [actions, path, active, tabs, state, layout, panes, activePaneId, reveal],
  );

  return <WorkspaceContext value={workspace}>{children}</WorkspaceContext>;
}

function layoutInfo(
  node: LayoutNode,
  infos: ReadonlyMap<Pane, PaneInfo>,
): LayoutInfo {
  if (node.kind === "pane") {
    const pane = infos.get(node);
    if (pane === undefined) throw new Error("A pane of the layout is missing");
    return { kind: "pane", pane };
  }
  return {
    kind: "split",
    id: node.id,
    direction: node.direction,
    sizes: node.sizes,
    children: node.children.map((child) => layoutInfo(child, infos)),
  };
}

function paneInfo(pane: Pane): PaneInfo {
  return {
    id: pane.id,
    path: noteOf(pane),
    canGoBack: pane.index > 0,
    canGoForward: pane.index < pane.history.length - 1,
  };
}
