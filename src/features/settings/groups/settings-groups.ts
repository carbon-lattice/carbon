import { type MessageKey } from "../../i18n/i18n";
import {
  AppearanceIcon,
  DailyNoteIcon,
  EditorIcon,
  FormatNoteIcon,
  GeneralIcon,
  ModulesIcon,
  ShortcutsIcon,
  SpellingIcon,
  TemplatesIcon,
  VersionsIcon,
  type IconComponent,
} from "../../../ui/icons";
import { historyEnabledPreference } from "../../history/history-options";
import { templatesEnabledPreference } from "../../templates/template-options";
import { dailyNotesEnabledPreference } from "../../daily-notes/daily-note-options";
import { formatterEnabledPreference } from "../../formatter/formatter-options";
import { spellingEnabledPreference } from "../../spelling/spelling-options";

/** The groups of settings, listed at the left of the dialog. */
export type SettingsGroup =
  | "general"
  | "appearance"
  | "editor"
  | "modules"
  | "shortcuts"
  | "history"
  | "dailyNotes"
  | "templates"
  | "formatter"
  | "spelling";

/**
 * The groups, in the order of the column, each with its icon: 16 by 16
 * outlines, drawn as the other icons of the app.
 */
export const GROUPS: readonly {
  group: SettingsGroup;
  label: MessageKey;
  icon: IconComponent;
}[] = [
  {
    group: "general",
    label: "settings.general",
    icon: GeneralIcon,
  },
  {
    group: "appearance",
    label: "settings.appearance",
    icon: AppearanceIcon,
  },
  {
    group: "editor",
    label: "settings.editor",
    icon: EditorIcon,
  },
  {
    group: "modules",
    label: "settings.modules",
    icon: ModulesIcon,
  },
  {
    group: "shortcuts",
    label: "settings.shortcuts",
    icon: ShortcutsIcon,
  },
];

/** A group of settings with its name and icon, for the column. */
export interface GroupTab {
  group: SettingsGroup;
  label: MessageKey;
  icon: IconComponent;
}

/**
 * The settings of the modules, each a group of its own, listed under the
 * others while its module is on (`ModuleSettings` turns them on and off).
 */
export const MODULE_GROUPS: readonly GroupTab[] = [
  { group: "history", label: "modules.history", icon: VersionsIcon },
  { group: "dailyNotes", label: "modules.dailyNotes", icon: DailyNoteIcon },
  { group: "templates", label: "modules.templates", icon: TemplatesIcon },
  { group: "formatter", label: "modules.formatter", icon: FormatNoteIcon },
  { group: "spelling", label: "modules.spelling", icon: SpellingIcon },
];

/** The groups of the modules that are on, in the order of the column. */
export function useModuleGroups(): readonly GroupTab[] {
  const enabled: Partial<Record<SettingsGroup, boolean>> = {
    history: historyEnabledPreference.use(),
    dailyNotes: dailyNotesEnabledPreference.use(),
    templates: templatesEnabledPreference.use(),
    formatter: formatterEnabledPreference.use(),
    spelling: spellingEnabledPreference.use(),
  };
  return MODULE_GROUPS.filter(({ group }) => enabled[group] !== false);
}
