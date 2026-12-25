import type { EditorView } from "@codemirror/view";
import { useMemo } from "react";
import { keys, useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { CURSOR_COMMANDS } from "./multi-cursor";

/**
 * Several cursors (`multiCursor`) in the command palette, for the note of
 * the active pane while it can be edited.
 */
export function useCursorCommands(
  view: () => EditorView | null,
  active: boolean,
  readOnly: boolean,
): void {
  const t = useT();
  const offered = active && !readOnly;
  useCommands(
    useMemo(
      () =>
        offered
          ? CURSOR_COMMANDS.map((command) => ({
              id: command.id,
              title: t(command.id),
              shortcut: keys(command.keys),
              run: () => {
                const editor = view();
                if (editor === null) return;
                command.run(editor);
                editor.focus();
              },
            }))
          : [],
      [offered, t, view],
    ),
  );
}
