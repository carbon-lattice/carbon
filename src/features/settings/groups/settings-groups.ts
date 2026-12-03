import { type MessageKey } from "../../i18n/i18n";
import {
  AppearanceIcon,
  EditorIcon,
  FontsIcon,
  GeneralIcon,
  ModulesIcon,
  NotesIcon,
  ShortcutsIcon,
  VersionsIcon,
  type IconComponent,
} from "../../../ui/icons";
import { historyEnabledPreference } from "../../history/history-options";

/** The groups of settings, listed at the left of the dialog. */
export type SettingsGroup =
  | "general"
  | "appearance"
  | "fonts"
  | "notes"
  | "editor"
  | "modules"
  | "shortcuts"
  | "history";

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
    group: "fonts",
    label: "settings.fonts",
    icon: FontsIcon,
  },
  {
    group: "notes",
    label: "settings.notes",
    icon: NotesIcon,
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
];

/** The groups of the modules that are on, in the order of the column. */
export function useModuleGroups(): readonly GroupTab[] {
  const history = historyEnabledPreference.use();
  return MODULE_GROUPS.filter(({ group }) => group !== "history" || history);
}
