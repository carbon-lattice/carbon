import { useEffect, useMemo } from "react";
import { useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { matchesShortcut, useShortcutLabel } from "../shortcuts/shortcuts";
import { createSignal, useSignal } from "../../lib/signal";
import { homeEnabledPreference } from "./home-options";

/** The id of the command that goes to the start page and back. */
export const TOGGLE_HOME = "shell.home";

// Whether the start page is shown: the button in the top row, its keys
// and the workspace all change it.
const changes = createSignal();
let home = false;
// Whether the start page is on the screen: asked for, or no note open.
let shown = false;

function set(next: boolean) {
  if (next === home) return;
  home = next;
  changes.notify();
}

/**
 * Shows the start page in place of the notes, or the notes again. On the
 * start page shown for want of a note, nothing changes.
 */
export function toggleHome(): void {
  set(!shown);
}

/**
 * Tells whether the start page is on the screen, as the note area draws
 * it: asked for, or with no note open, and the graph not shown.
 */
export function setStartShown(next: boolean): void {
  if (next === shown) return;
  shown = next;
  changes.notify();
}

/** Whether the start page is on the screen: its button in the top row. */
export function useStartShown(): boolean {
  return useSignal(changes, () => shown);
}

/**
 * Leaves the start page for the notes: a tab opened, chosen, or moved
 * through its history shows its note (`WorkspaceProvider`).
 */
export function leaveHome(): void {
  set(false);
}

/** Whether the start page is shown in place of the open notes. */
export function useHome(): boolean {
  return useSignal(changes, () => home);
}

/**
 * The start page, the mark of the app and a few commands, shown in place
 * of the notes without closing their tabs: from its button in the top
 * row, the palette and its keys (Ctrl+Shift+H). The same again, or a note
 * opened, shows the notes. Not while its module is off: the notes show
 * again.
 */
export function useHomeCommand(): void {
  const t = useT();
  const shortcut = useShortcutLabel("shell.home");
  const enabled = homeEnabledPreference.use();
  useCommands(
    useMemo(
      () =>
        enabled
          ? [
              {
                id: TOGGLE_HOME,
                title: t("shell.home"),
                shortcut,
                run: toggleHome,
              },
            ]
          : [],
      [t, shortcut, enabled],
    ),
  );

  useEffect(() => {
    if (!enabled) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!matchesShortcut(event, "shell.home")) return;
      toggleHome();
      event.preventDefault();
      event.stopPropagation();
    }
    // Capture: the shortcut is taken before the focused element sees it.
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      // A vault closed, or the module turned off: the notes show again.
      leaveHome();
    };
  }, [enabled]);
}
