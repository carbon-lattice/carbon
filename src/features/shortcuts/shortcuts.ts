import { useMemo } from "react";
import { isMac, keys } from "../commands/commands";
import type { MessageKey, MessageParams } from "../i18n/i18n";
import { preference } from "../settings/preference";
import { bindingOf, type Binding } from "./keymap";

/** The parts the settings list the shortcuts in. */
export type ShortcutSection = "app" | "editor" | "templates";

/**
 * A shortcut of a command of the palette: its keys run the command of its
 * id while it is offered (`useCommandShortcuts`), and the palette shows
 * them beside it.
 */
const command = true;

/** Its command acts on the text of a note: only from there, not elsewhere. */
const inNote = true;

/**
 * The shortcuts the settings can change, in the order they list them, by
 * part, with the keys they have until the user picks others ("" for
 * none). Those of the editor are as in Obsidian where the keys are free.
 */
export const SHORTCUTS = [
  { id: "palette.open", label: "palette.open", fallback: "Mod+P" },
  { id: "switcher.open", label: "switcher.open", fallback: "Mod+O" },
  // Mod+I is italic now, as in Obsidian: no keys until new ones are chosen.
  { id: "tabs.open", label: "tabSwitcher.open", fallback: "" },
  { id: "shell.home", label: "shell.home", fallback: "Mod+Shift+H" },
  { id: "search.open", label: "shell.searchAll", fallback: "Mod+Shift+F" },
  { id: "workspace.closeTab", label: "workspace.closeTab", fallback: "Mod+W" },
  {
    id: "editor.readingMode",
    label: "editor.toggleReading",
    fallback: "Mod+E",
  },
  { id: "editor.sourceMode", label: "editor.toggleSource", fallback: "" },
  // Mod+B is bold now, as in Obsidian: no keys until new ones are chosen.
  { id: "shell.sidebar", label: "shell.toggleLeftPanel", fallback: "" },
  {
    id: "shell.rightPanel",
    label: "shell.toggleRightPanel",
    fallback: "Mod+Shift+B",
  },
  { id: "shell.toolbar", label: "shell.toggleToolbar", fallback: "Mod+`" },
  { id: "settings.open", label: "settings.open", fallback: "Mod+," },
  { id: "emoji.open", label: "emoji.open", fallback: "Mod+." },

  {
    id: "editor.bold",
    label: "format.bold",
    fallback: "Mod+B",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.italic",
    label: "format.italic",
    fallback: "Mod+I",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.strikethrough",
    label: "format.strikethrough",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.highlight",
    label: "format.highlight",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.inlineCode",
    label: "format.code",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.subscript",
    label: "format.subscript",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.superscript",
    label: "format.superscript",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.clearFormatting",
    label: "format.clear",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.insertLink",
    label: "format.link",
    fallback: "Mod+K",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.insertWikiLink",
    label: "format.wikiLink",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.insertFootnote",
    label: "format.footnote",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.comment",
    label: "editor.comment",
    fallback: "Mod+/",
    section: "editor",
    command,
    inNote,
  },
  ...([1, 2, 3, 4, 5, 6] as const).map(
    (level) =>
      ({
        id: `editor.heading${level}`,
        label: "format.headingLevel",
        params: { level },
        fallback: "",
        section: "editor",
        command,
        inNote,
      }) as const,
  ),
  {
    id: "editor.bulletList",
    label: "format.bulletList",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.orderedList",
    label: "format.orderedList",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.taskList",
    label: "format.taskList",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.quote",
    label: "format.quote",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.codeBlock",
    label: "format.codeBlock",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.formatNote",
    label: "editor.formatNote",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.exportPdf",
    label: "editor.exportPdf",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.toggleFold",
    label: "fold.toggle",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.foldAll",
    label: "fold.all",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },
  {
    id: "editor.unfoldAll",
    label: "fold.unfoldAll",
    fallback: "",
    section: "editor",
    command,
    inNote,
  },

  {
    id: "templates.insert",
    label: "templates.insert",
    fallback: "",
    section: "templates",
    command,
    inNote,
  },
  {
    id: "templates.newNote",
    label: "templates.newNote",
    fallback: "",
    section: "templates",
    command,
  },
  {
    id: "templates.insertDate",
    label: "templates.insertDate",
    fallback: "",
    section: "templates",
    command,
    inNote,
  },
  {
    id: "templates.insertTime",
    label: "templates.insertTime",
    fallback: "",
    section: "templates",
    command,
    inNote,
  },
  {
    id: "templates.fill",
    label: "templates.fill",
    fallback: "",
    section: "templates",
    command,
    inNote,
  },
] as const satisfies readonly {
  id: string;
  label: MessageKey;
  /** Put into the label, as the level of a heading. */
  params?: MessageParams;
  fallback: Binding;
  /** The part it is listed in; "app" without one. */
  section?: ShortcutSection;
  /** Runs the command of the palette with its id. */
  command?: true;
  /** Only from the text of a note, the command acting on it. */
  inNote?: true;
}[];

export type ShortcutId = (typeof SHORTCUTS)[number]["id"];

/**
 * Keys the app uses in ways the settings do not change: editing, find,
 * zoom, history, tabs, the whole screen. A shortcut may not take them.
 */
const RESERVED: readonly Binding[] = [
  "Mod+A",
  "Mod+C",
  "Mod+V",
  "Mod+X",
  "Mod+S",
  "Mod+Z",
  "Mod+Shift+Z",
  "Mod+Y",
  "Mod+F",
  "Mod+H",
  "Mod+=",
  "Mod+-",
  "Mod+0",
  "Alt+Left",
  "Alt+Right",
  isMac ? "Ctrl+Tab" : "Mod+Tab",
  isMac ? "Ctrl+Shift+Tab" : "Mod+Shift+Tab",
  "F11",
];

/** Whether the app uses `binding` for something the settings do not list. */
export function isReserved(binding: Binding): boolean {
  return RESERVED.includes(binding);
}

/** The shortcuts changed from their defaults; "" for one with no keys. */
type Overrides = Readonly<Partial<Record<ShortcutId, Binding>>>;

const IDS: readonly string[] = SHORTCUTS.map((s) => s.id);

const overridesPreference = preference<Overrides>(
  "carbon.shortcuts",
  {},
  (stored) => {
    try {
      const parsed: unknown = JSON.parse(stored);
      if (typeof parsed !== "object" || parsed === null) return undefined;
      // What a later version stored and this one does not know is left out.
      return Object.fromEntries(
        Object.entries(parsed).filter(
          ([id, binding]) => IDS.includes(id) && typeof binding === "string",
        ),
      ) as Overrides;
    } catch {
      return undefined;
    }
  },
  JSON.stringify,
);

function fallbackOf(id: ShortcutId): Binding {
  return SHORTCUTS.find((s) => s.id === id)?.fallback ?? "";
}

function bindingIn(overrides: Overrides, id: ShortcutId): Binding | null {
  const binding = overrides[id] ?? fallbackOf(id);
  return binding === "" ? null : binding;
}

/** The keys of a shortcut now, or `null` if it has none. */
export function bindingFor(id: ShortcutId): Binding | null {
  return bindingIn(overridesPreference.get(), id);
}

/** The keys of a shortcut, kept up to date in a component. */
export function useBinding(id: ShortcutId): Binding | null {
  return bindingIn(overridesPreference.use(), id);
}

/** The keys of a shortcut as the user reads them, such as "Ctrl+B". */
export function useShortcutLabel(id: ShortcutId): string | undefined {
  const binding = useBinding(id);
  return binding === null ? undefined : keys(binding);
}

/** Whether a shortcut has the keys it has by default. */
export function isDefault(id: ShortcutId, binding: Binding | null): boolean {
  return binding === fallbackOf(id);
}

/**
 * Gives a shortcut new keys, or none with `null`. Another shortcut with
 * the same keys keeps them: the settings mark both (`useConflicts`).
 */
export function setBinding(id: ShortcutId, binding: Binding | null): void {
  const next: Partial<Record<ShortcutId, Binding>> = {
    ...overridesPreference.get(),
  };
  if ((binding ?? "") === fallbackOf(id)) delete next[id];
  else next[id] = binding ?? "";
  overridesPreference.set(next);
}

/** The shortcuts that share their keys with another one. */
export function useConflicts(): ReadonlySet<ShortcutId> {
  const overrides = overridesPreference.use();
  const byBinding = new Map<Binding, ShortcutId[]>();
  for (const { id } of SHORTCUTS) {
    const binding = bindingIn(overrides, id);
    if (binding === null) continue;
    byBinding.set(binding, [...(byBinding.get(binding) ?? []), id]);
  }
  return new Set(
    [...byBinding.values()].filter((ids) => ids.length > 1).flat(),
  );
}

/** Gives every shortcut its default keys. */
export function resetAllBindings(): void {
  overridesPreference.set({});
}

/** Whether any shortcut has keys other than its default. */
export function useAnyChanged(): boolean {
  return Object.keys(overridesPreference.use()).length > 0;
}

// While the settings record keys for a shortcut, no shortcut runs.
let recording = false;

/** Whether keys are being recorded for a shortcut. */
export function isRecordingShortcut(): boolean {
  return recording;
}

export function setRecordingShortcut(on: boolean): void {
  recording = on;
}

/** Whether a key press is the shortcut `id`, as the user has set it. */
export function matchesShortcut(event: KeyboardEvent, id: ShortcutId): boolean {
  if (recording) return false;
  const binding = bindingFor(id);
  return binding !== null && bindingOf(event, isMac) === binding;
}

/**
 * The shortcuts that run a command of the palette, and whether each acts
 * on the text of a note (`inNote`).
 */
export const COMMAND_SHORTCUTS: readonly {
  id: ShortcutId;
  inNote: boolean;
}[] = SHORTCUTS.filter((s) => "command" in s).map((s) => ({
  id: s.id,
  inNote: "inNote" in s,
}));

/**
 * The keys of the shortcuts of commands as the user reads them, by the id
 * of the command, kept up to date in a component: for the palette.
 */
export function useCommandShortcutLabels(): ReadonlyMap<string, string> {
  const overrides = overridesPreference.use();
  return useMemo(() => {
    const labels = new Map<string, string>();
    for (const { id } of COMMAND_SHORTCUTS) {
      const binding = bindingIn(overrides, id);
      if (binding !== null) labels.set(id, keys(binding));
    }
    return labels;
  }, [overrides]);
}
