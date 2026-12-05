import type { Vault } from "@carbon-lattice/core";
import { useCallback, useMemo } from "react";
import { useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { useWorkspace } from "../workspace/workspace";
import { log } from "../log/log";
import { templatesEnabledPreference } from "../templates/template-options";
import { dailyNotesEnabledPreference } from "./daily-note-options";

/** The command that opens today's daily note, offered in the toolbar. */
export const OPEN_DAILY_NOTE = "dailyNote.open";

/**
 * Offers "Open today's note": the daily note of today, made the first
 * time it is opened that day (`vault.dailyNotes`), from its template while
 * the module of templates is on, in the active tab. Not offered while the
 * module of daily notes is off.
 */
export function useDailyNote(vault: Vault): void {
  const t = useT();
  const { open } = useWorkspace();
  const templates = templatesEnabledPreference.use();
  const enabled = dailyNotesEnabledPreference.use();

  const openToday = useCallback(async () => {
    const { path, cursor } = await vault.dailyNotes.open(new Date(), {
      template: templates,
    });
    open(path, cursor === undefined ? undefined : { at: cursor });
  }, [vault, open, templates]);

  useCommands(
    useMemo(
      () =>
        enabled
          ? [
              {
                id: OPEN_DAILY_NOTE,
                title: t("dailyNote.open"),
                run: () => {
                  openToday().catch((reason: unknown) =>
                    log.error("Could not open today's note", reason),
                  );
                },
              },
            ]
          : [],
      [t, openToday, enabled],
    ),
  );
}
