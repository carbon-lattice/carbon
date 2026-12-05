import { preference } from "../settings/preference";

/**
 * Whether the graph is on, a module that can be turned off in the
 * settings: off, neither the graph of the vault nor the local one shows,
 * nor their commands, the button in the top row and the tab of the right
 * panel.
 */
export const graphEnabledPreference = preference<boolean>(
  "carbon.graph.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
