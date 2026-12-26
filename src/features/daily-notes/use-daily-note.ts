import type { Vault } from "@carbon-lattice/core";
import { useCallback, useEffect, useMemo } from "react";
import { useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { useWorkspace } from "../workspace/workspace";
import { log } from "../log/log";
import { templatesEnabledPreference } from "../templates/template-options";
import { dailyNotesEnabledPreference } from "./daily-note-options";
import { onDayAsked } from "./open-day";

/** The command that opens today's daily note, offered in the toolbar. */
export const OPEN_DAILY_NOTE = "dailyNote.open";

/**
 * Offers "Open today's note": the daily note of today, made the first
 * time it is opened that day (`vault.dailyNotes`), from its template while
 * the module of templates is on, in the active tab. Not offered while the
 * module of daily notes is off. Opens the note of any other day too, as
 * the calendar asks for it (`askForDay`), whether that module is on or not.
 */
export function useDailyNote(vault: Vault): void {
  const t = useT();
  const { open } = useWorkspace();
  const templates = templatesEnabledPreference.use();
  const enabled = dailyNotesEnabledPreference.use();

  const openDay = useCallback(
    (day: Date) => {
      vault.dailyNotes.open(day, { template: templates }).then(
        ({ path, cursor }) =>
          open(path, cursor === undefined ? undefined : { at: cursor }),
        (reason: unknown) => log.error("Could not open a daily note", reason),
      );
    },
    [vault, open, templates],
  );

  useEffect(() => onDayAsked(openDay), [openDay]);

  useCommands(
    useMemo(
      () =>
        enabled
          ? [
              {
                id: OPEN_DAILY_NOTE,
                title: t("dailyNote.open"),
                run: () => openDay(new Date()),
              },
            ]
          : [],
      [t, openDay, enabled],
    ),
  );
}
