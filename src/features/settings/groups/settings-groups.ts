import { type MessageKey } from "../../i18n/i18n";
import {
  AppearanceIcon,
  EditorIcon,
  FontsIcon,
  GeneralIcon,
  ModulesIcon,
  NotesIcon,
  ShortcutsIcon,
  type IconComponent,
} from "../../../ui/icons";

/** The groups of settings, listed at the left of the dialog. */
export type SettingsGroup =
  | "general"
  | "appearance"
  | "fonts"
  | "notes"
  | "editor"
  | "modules"
  | "shortcuts";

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
