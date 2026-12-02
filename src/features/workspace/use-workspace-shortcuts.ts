import { useCallback, useEffect, useMemo } from "react";
import { useCommands, type Command } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { useWorkspace } from "./workspace";
import {
  isRecordingShortcut,
  matchesShortcut,
  useShortcutLabel,
} from "../shortcuts/shortcuts";

/**
 * Keys and mouse buttons that work anywhere in the workspace, and the
 * same actions as commands of the palette:
 *
 * - Alt+Left / Alt+Right, and the back / forward mouse buttons: history
 * - Ctrl+W, or the keys the settings give it: close the active pane, or
 *   the tab when the pane is alone in it
 * - Ctrl+Tab / Ctrl+Shift+Tab: the next / previous tab
 *
 * On a Mac, Cmd takes the place of Ctrl for closing a tab. The palette
 * also opens the note in the pane beside, and splits the active pane.
 */
export function useWorkspaceShortcuts(): void {
  const t = useT();
  const closeTabShortcut = useShortcutLabel("workspace.closeTab");
  const {
    path,
    tabs,
    activeTabId,
    activateTab,
    closeTab,
    back,
    forward,
    open,
    split,
    panes,
    activePaneId,
    closePane,
    movePane,
  } = useWorkspace();
  const splitTab = panes.length > 1;

  const closeActiveTab = useCallback(() => {
    if (splitTab && activePaneId !== null) closePane(activePaneId);
    else if (activeTabId !== null) closeTab(activeTabId);
  }, [splitTab, activePaneId, activeTabId, closePane, closeTab]);

  /** Activates the tab `step` places on, round the ends. */
  const stepTab = useCallback(
    (step: number) => {
      const at = tabs.findIndex((tab) => tab.id === activeTabId);
      if (at === -1) return;
      activateTab(tabs[(at + step + tabs.length) % tabs.length].id);
    },
    [tabs, activeTabId, activateTab],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isRecordingShortcut()) return;
      const command = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (matchesShortcut(event, "workspace.closeTab")) closeActiveTab();
      else if (event.altKey && !command && key === "arrowleft") back();
      else if (event.altKey && !command && key === "arrowright") forward();
      else if (event.ctrlKey && key === "tab") {
        stepTab(event.shiftKey ? -1 : 1);
      } else return;
      // The editor has uses of its own for some of these keys.
      event.preventDefault();
      event.stopPropagation();
    }

    function onMouseUp(event: MouseEvent) {
      if (event.button === 3) back();
      else if (event.button === 4) forward();
      else return;
      event.preventDefault();
    }

    // Capture: the shortcut is taken before the focused element sees it.
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [back, forward, closeActiveTab, stepTab]);

  useCommands(
    useMemo(() => {
      const commands: Command[] = [
        {
          id: "workspace.back",
          title: t("workspace.back"),
          shortcut: "Alt+Left",
          run: back,
        },
        {
          id: "workspace.forward",
          title: t("workspace.forward"),
          shortcut: "Alt+Right",
          run: forward,
        },
      ];
      if (activeTabId === null || activePaneId === null) return commands;
      return [
        ...commands,
        {
          id: "workspace.closeTab",
          title: t(splitTab ? "workspace.closePane" : "workspace.closeTab"),
          shortcut: closeTabShortcut,
          run: closeActiveTab,
        },
        {
          id: "workspace.nextTab",
          title: t("workspace.nextTab"),
          shortcut: "Ctrl+Tab",
          run: () => stepTab(1),
        },
        {
          id: "workspace.previousTab",
          title: t("workspace.previousTab"),
          shortcut: "Ctrl+Shift+Tab",
          run: () => stepTab(-1),
        },
        {
          id: "workspace.splitRight",
          title: t("workspace.splitRight"),
          run: () => split(activePaneId, "row"),
        },
        {
          id: "workspace.splitDown",
          title: t("workspace.splitDown"),
          run: () => split(activePaneId, "column"),
        },
        ...(splitTab
          ? [
              {
                id: "workspace.moveToNewTab",
                title: t("workspace.moveToNewTab"),
                run: () => movePane(activePaneId, { index: tabs.length }),
              },
            ]
          : []),
        ...(path === null
          ? []
          : [
              {
                id: "workspace.openBeside",
                title: t("workspace.openBeside"),
                run: () => open(path, { target: "beside" }),
              },
            ]),
      ];
    }, [
      t,
      path,
      activeTabId,
      back,
      forward,
      closeActiveTab,
      stepTab,
      open,
      split,
      splitTab,
      activePaneId,
      movePane,
      tabs.length,
      closeTabShortcut,
    ]),
  );
}
