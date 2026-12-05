import { preference } from "../settings/preference";

/**
 * Whether the templates are on, a module that can be turned off in the
 * settings: off, a daily note starts as any new note does and the
 * settings of the templates are hidden. The templates chosen stay for
 * when it is on again.
 */
export const templatesEnabledPreference = preference<boolean>(
  "carbon.templates.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
