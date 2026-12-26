import { preference } from "../../settings/preference";

/**
 * Whether the saved layouts are on, a module that can be turned off in
 * the settings: off, neither their dialog, their commands nor their button
 * in the toolbar shows. The layouts saved stay for when it is on again.
 */
export const layoutsEnabledPreference = preference<boolean>(
  "carbon.layouts.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
