import { preference } from "../settings/preference";

/**
 * Whether the calendar is on, a module in the making, off until turned on
 * in the settings: on, its button stands in the top row, greyed out until
 * the calendar is there.
 */
export const calendarEnabledPreference = preference<boolean>(
  "carbon.calendar.enabled",
  false,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
