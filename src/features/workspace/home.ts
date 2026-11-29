import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { matchesShortcut, useShortcutLabel } from "../shortcuts/shortcuts";

/** The id of the command that goes to the start page and back. */
export const TOGGLE_HOME = "shell.home";

// Whether the start page is shown: the button of the toolbar, its keys
// and the workspace all change it.
const listeners = new Set<() => void>();
let home = false;

function set(next: boolean) {
  if (next === home) return;
  home = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Shows the start page in place of the notes, or the notes again. */
export function toggleHome(): void {
  set(!home);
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
  return useSyncExternalStore(subscribe, () => home);
}

/**
 * The start page, the mark of the app and a few commands, shown in place
 * of the notes without closing their tabs: from the toolbar, the palette
 * and its keys (Ctrl+Shift+H). The same again, or a note opened, shows
 * the notes.
 */
export function useHomeCommand(): void {
  const t = useT();
  const shortcut = useShortcutLabel("shell.home");
  useCommands(
    useMemo(
      () => [
        {
          id: TOGGLE_HOME,
          title: t("shell.home"),
          shortcut,
          run: toggleHome,
        },
      ],
      [t, shortcut],
    ),
  );

  useEffect(() => {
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
      // A vault closed: the next one opens on its notes.
      leaveHome();
    };
  }, []);
}
