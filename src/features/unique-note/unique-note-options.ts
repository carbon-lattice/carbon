import { preference } from "../settings/preference";

/**
 * Whether the unique notes are on, a module that can be turned off in the
 * settings: off, neither their command nor their button in the toolbar
 * shows. The notes made stay as any other.
 */
export const uniqueNoteEnabledPreference = preference<boolean>(
  "carbon.uniqueNote.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
