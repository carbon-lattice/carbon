import type { EditorView } from "@codemirror/view";
import { useMemo } from "react";
import { useCommands } from "../../commands/commands";
import { useT } from "../../i18n/i18n";
import {
  foldEverything,
  toggleFoldAtCursor,
  unfoldEverything,
} from "./folding";

/**
 * Folding in the command palette, for the note of the active pane, in
 * reading mode too.
 */
export function useFoldCommands(
  view: () => EditorView | null,
  active: boolean,
): void {
  const t = useT();
  useCommands(
    useMemo(() => {
      if (!active) return [];
      const run = (command: (view: EditorView) => void) => () => {
        const editor = view();
        if (editor !== null) command(editor);
      };
      return [
        {
          id: "editor.toggleFold",
          title: t("fold.toggle"),
          run: run(toggleFoldAtCursor),
        },
        {
          id: "editor.foldAll",
          title: t("fold.all"),
          run: run(foldEverything),
        },
        {
          id: "editor.unfoldAll",
          title: t("fold.unfoldAll"),
          run: run(unfoldEverything),
        },
      ];
    }, [active, t, view]),
  );
}
