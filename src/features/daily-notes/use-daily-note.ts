import type { Vault } from "@carbon-lattice/core";
import { useCallback, useMemo } from "react";
import { useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { useWorkspace } from "../workspace/workspace";
import { log } from "../log/log";

/** The command that opens today's daily note, offered in the toolbar. */
export const OPEN_DAILY_NOTE = "dailyNote.open";

/**
 * Offers "Open today's note": the daily note of today, made the first
 * time it is opened that day (`vault.dailyNotes`), in the active tab.
 */
export function useDailyNote(vault: Vault): void {
  const t = useT();
  const { open } = useWorkspace();

  const openToday = useCallback(async () => {
    const { path } = await vault.dailyNotes.open(new Date());
    open(path);
  }, [vault, open]);

  useCommands(
    useMemo(
      () => [
        {
          id: OPEN_DAILY_NOTE,
          title: t("dailyNote.open"),
          run: () => {
            openToday().catch((reason: unknown) =>
              log.error("Could not open today's note", reason),
            );
          },
        },
      ],
      [t, openToday],
    ),
  );
}
