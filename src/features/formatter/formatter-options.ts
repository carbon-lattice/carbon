import { DEFAULT_FORMAT_RULES, type FormatRules } from "@carbon-lattice/core";
import { isRecord } from "../../lib/guards";
import { preference } from "../settings/preference";

/**
 * Whether the formatting of notes is on, a module that can be turned off
 * in the settings: off, neither its button above a note, its command and
 * shortcut, nor the formatting on Ctrl+S is there. Its settings stay for
 * when it is on again.
 */
export const formatterEnabledPreference = preference<boolean>(
  "carbon.formatter.enabled",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);

/**
 * Whether Ctrl+S formats the note before saving it (`formatNote`), while
 * the module is on: on until turned off. Only Ctrl+S: the saves made on
 * their own while typing leave the text alone.
 */
export const formatOnSavePreference = preference<boolean>(
  "carbon.note.formatOnSave",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);

/** The rules of the formatting, in the order the settings list them. */
export const FORMAT_RULES = [
  "start",
  "blocks",
  "inside",
  "lists",
  "end",
  "tables",
  "comments",
] as const satisfies readonly (keyof FormatRules)[];

/**
 * Which rules of the formatting are on (`FormatRules`): all of them until
 * some are turned off. A rule a later version adds, not stored yet, is on.
 */
export const formatRulesPreference = preference<FormatRules>(
  "carbon.formatter.rules",
  DEFAULT_FORMAT_RULES,
  (stored) => {
    try {
      const value: unknown = JSON.parse(stored);
      if (!isRecord(value)) return undefined;
      const rules = { ...DEFAULT_FORMAT_RULES };
      for (const rule of FORMAT_RULES) {
        if (typeof value[rule] === "boolean") rules[rule] = value[rule];
      }
      return rules;
    } catch {
      return undefined;
    }
  },
  (value) => JSON.stringify(value),
);
