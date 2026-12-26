import { preference } from "../settings/preference";

/**
 * Whether the calendar is on, a module that can be turned off in the
 * settings: off, its button does not show in the top row. The daily notes
 * it opens stay as any other.
 */
export const calendarEnabledPreference = preference<boolean>(
  "carbon.calendar.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
