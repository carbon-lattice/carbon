import { preference } from "../settings/preference";

/**
 * Whether the calendar is on, a module in the making: on, its button
 * stands in the top row, greyed out until the calendar is there. For now
 * it cannot be turned on: the settings offer no switch, and a value
 * stored before is not read, so it stays off.
 */
export const calendarEnabledPreference = preference<boolean>(
  "carbon.calendar.enabled",
  false,
  () => undefined,
);
