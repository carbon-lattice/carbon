import { preference } from "../settings/preference";

/**
 * Whether the notifications are on, a module in the making: on, the bell
 * stands in the top row and "Show notifications" in the palette. For now
 * it cannot be turned on: the settings offer no switch, and a value
 * stored before is not read, so it stays off.
 */
export const notificationsEnabledPreference = preference<boolean>(
  "carbon.notifications.enabled",
  false,
  () => undefined,
);
