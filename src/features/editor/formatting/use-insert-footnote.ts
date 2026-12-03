import type { EditorView } from "@codemirror/view";
import { useMemo } from "react";
import { useCommands } from "../../commands/commands";
import { useT } from "../../i18n/i18n";
import { insertFootnote } from "./insert-links";

/**
 * "Insert footnote" in the command palette (`insertFootnote`), for the
 * note of the active pane while it can be edited.
 */
export function useInsertFootnote(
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
          ? [
              {
                id: "editor.insertFootnote",
                title: t("editor.insertFootnote"),
                run: () => {
                  const editor = view();
                  const spec = editor && insertFootnote(editor.state);
                  if (!editor || !spec) return;
                  editor.dispatch(spec);
                  editor.focus();
                },
              },
            ]
          : [],
      [offered, t, view],
    ),
  );
}
