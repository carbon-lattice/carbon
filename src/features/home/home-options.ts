import { preference } from "../settings/preference";

/**
 * Whether the start page can be asked for, a module that can be turned
 * off in the settings: off, neither its button in the top row, its
 * command nor its keys are there. The start page still shows while no
 * note is open.
 */
export const homeEnabledPreference = preference<boolean>(
  "carbon.home.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
