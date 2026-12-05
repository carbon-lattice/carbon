import { preference } from "../settings/preference";

/**
 * Whether the templates are on, a module that can be turned off in the
 * settings: off, a daily note starts as any new note does, and neither
 * the folder of templates nor the template of the daily notes shows. The templates chosen stay for
 * when it is on again.
 */
export const templatesEnabledPreference = preference<boolean>(
  "carbon.templates.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);
