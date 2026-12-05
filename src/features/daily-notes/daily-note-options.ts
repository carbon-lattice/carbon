import { preference } from "../settings/preference";

/**
 * Whether the daily notes are on, a module that can be turned off in the
 * settings: off, neither their command nor their button in the toolbar
 * shows, nor their settings. The notes made stay as any other.
 */
export const dailyNotesEnabledPreference = preference<boolean>(
  "carbon.dailyNotes.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
