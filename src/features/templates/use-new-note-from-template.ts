import type { Vault } from "@carbon-lattice/core";
import { useMemo } from "react";
import { useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { log } from "../log/log";
import { useWorkspace } from "../workspace/workspace";
import { templatesEnabledPreference } from "./template-options";
import { pickTemplate } from "./use-template-picker";

/**
 * "Templates: New note from template" in the command palette while the
 * module of templates is on: a note made from the template picked from
 * the list, where new notes go (a setting of the vault), named
 * "Untitled" or, taken, "Untitled 1"... (`Templates.createNote`), opened
 * in the active tab with the cursor at its `{{cursor}}`.
 */
export function useNewNoteFromTemplate(vault: Vault): void {
  const t = useT();
  const { open, path: current } = useWorkspace();
  const enabled = templatesEnabledPreference.use();
  useCommands(
    useMemo(
      () =>
        enabled
          ? [
              {
                id: "templates.newNote",
                title: t("templates.newNote"),
                run: () =>
                  pickTemplate((template) => {
                    vault.notes
                      .newNoteFolder(current)
                      .then((folder) =>
                        vault.templates.createNote(
                          template,
                          folder,
                          t("templates.untitled"),
                          new Date(),
                        ),
                      )
                      .then(
                        ({ path, cursor }) =>
                          open(
                            path,
                            cursor === null ? undefined : { at: cursor },
                          ),
                        (reason: unknown) =>
                          log.error(
                            "Could not make a note from the template",
                            reason,
                          ),
                      );
                  }),
              },
            ]
          : [],
      [enabled, t, vault, current, open],
    ),
  );
}
