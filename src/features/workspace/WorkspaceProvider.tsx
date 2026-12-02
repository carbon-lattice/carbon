import type { NotePath, Vault } from "@carbon/core";
import { leaveHome } from "./home";
import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAppSettings } from "../settings/app-settings";
import { findNode } from "../vault/paths";
import {
  WorkspaceContext,
  type LayoutInfo,
  type PaneInfo,
  type Reveal,
  type Workspace,
} from "./workspace";
import {
  initialWorkspace,
  noteOf,
  panesOf,
  shownTab,
  workspaceReducer,
  type LayoutNode,
  type Pane,
  type WorkspaceState,
} from "./workspace-state";
import { loadWorkspace, saveWorkspace } from "./workspace-store";
import { log } from "../log/log";
import { useBeforeUpdate } from "../updates/update-state";

interface WorkspaceProviderProps {
  vault: Vault;
  /** The note to start with: the one that was shown last time. */
  initial: NotePath | null;
  children: ReactNode;
}

/**
 * Keeps the panes and tabs of one vault, and remembers them for the next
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

  const { panes, layout } = useMemo(() => {
    const infos = new Map<Pane, PaneInfo>();
    for (const pane of panesOf(state.root)) infos.set(pane, paneInfo(pane));
    return {
      panes: [...infos.values()],
      layout: layoutInfo(state.root, infos),
    };
  }, [state.root]);
  const activeIndex = Math.max(
    0,
    panes.findIndex((pane) => pane.id === state.activePane),
  );
  const { path } = panes[activeIndex];

  useEffect(() => {
    void setLastOpenedNote(vault.root, path);
  }, [vault, path, setLastOpenedNote]);

  useEffect(() => {
    saveWorkspace(vault.root, state);
  }, [vault, state]);

  useEffect(() => {
    const notes = new Set(
      panesOf(first.root).flatMap((pane) =>
        pane.tabs.flatMap((tab) => tab.history),
      ),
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
      | "tabs"
      | "activeTabId"
      | "canGoBack"
      | "canGoForward"
      | "panes"
      | "activePane"
      | "activePaneId"
      | "layout"
      | "reveal"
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
        dispatch({ type: "activate", id });
      },
      closeTab: (id) => {
        setReveal(null);
        dispatch({ type: "close", id });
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
      resizeSplit: (id, sizes) => dispatch({ type: "resize", id, sizes }),
      moved: (from, to) => {
        dispatch({ type: "moved", from, to });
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

  const workspace = useMemo<Workspace>(() => {
    const pane = panes[activeIndex];
    return {
      ...actions,
      path: pane.path,
      tabs: pane.tabs,
      activeTabId: pane.activeTabId,
      canGoBack: pane.canGoBack,
      canGoForward: pane.canGoForward,
      panes,
      activePane: activeIndex,
      activePaneId: pane.id,
      layout,
      // For the editor of the active pane, which `open` shows the note in.
      reveal: reveal !== null && pane.path === reveal.path ? reveal : null,
    };
  }, [actions, panes, layout, activeIndex, reveal]);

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
  const shown = shownTab(pane);
  return {
    id: pane.id,
    tabs: pane.tabs.map((tab) => ({ id: tab.id, path: noteOf(tab) })),
    activeTabId: pane.activeId,
    path: shown ? noteOf(shown) : null,
    canGoBack: shown !== undefined && shown.index > 0,
    canGoForward: shown !== undefined && shown.index < shown.history.length - 1,
  };
}
