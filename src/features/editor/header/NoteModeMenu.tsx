import { Menu } from "@base-ui/react/menu";
import { Shortcut } from "../../../ui/Shortcut";
import { useT, type MessageKey } from "../../i18n/i18n";
import { useShortcutLabel } from "../../shortcuts/shortcuts";
import { Tooltip } from "../../../ui/Tooltip";
import {
  LiveModeIcon,
  ReadingModeIcon,
  SourceModeIcon,
  type IconComponent,
} from "../../../ui/icons";
import { MenuPanel, MenuRadioItem, MenuRadioMark } from "../../../ui/menu";
import type { NoteMode } from "./use-note-mode";

/** The icon of each mode. */
const icons: Record<NoteMode, IconComponent> = {
  source: SourceModeIcon,
  live: LiveModeIcon,
  reading: ReadingModeIcon,
};

const labels: Record<NoteMode, MessageKey> = {
  source: "editor.source",
  live: "editor.live",
  reading: "editor.read",
};

const MODES: readonly NoteMode[] = ["source", "live", "reading"];

function ModeIcon({ mode, className }: { mode: NoteMode; className: string }) {
  const Mode = icons[mode];
  return <Mode className={className} />;
}

/**
 * The mode of the note, in the bar above it: a button with the icon of
 * the mode it is in, and a menu of the three to choose another.
 */
export function NoteModeMenu({
  mode,
  onChange,
}: {
  mode: NoteMode;
  onChange: (mode: NoteMode) => void;
}) {
  const t = useT();
  const shortcuts: Record<NoteMode, string | undefined> = {
    source: useShortcutLabel("editor.sourceMode"),
    live: undefined,
    reading: useShortcutLabel("editor.readingMode"),
  };

  return (
    <Menu.Root>
      <Tooltip label={t("editor.mode")}>
        <Menu.Trigger
          aria-label={`${t("editor.mode")}: ${t(labels[mode])}`}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-100 hover:bg-selected hover:text-fg data-popup-open:bg-selected data-popup-open:text-fg"
        >
          <ModeIcon mode={mode} className="size-5" />
        </Menu.Trigger>
      </Tooltip>
      <MenuPanel
        positioner={{
          side: "bottom",
          align: "end",
          sideOffset: 4,
          collisionPadding: 8,
        }}
        // Not back to the button: closed by Escape, base-ui would draw its
        // focus ring on it.
        popup={{ finalFocus: false }}
        className="w-max"
      >
        <Menu.RadioGroup
          value={mode}
          onValueChange={(value: NoteMode) => onChange(value)}
        >
          {MODES.map((value) => (
            <MenuRadioItem key={value} value={value}>
              <ModeIcon mode={value} className="size-4.5 shrink-0 text-muted" />
              <span className="flex-1">{t(labels[value])}</span>
              {shortcuts[value] !== undefined && (
                <Shortcut text={shortcuts[value]} />
              )}
              <MenuRadioMark />
            </MenuRadioItem>
          ))}
        </Menu.RadioGroup>
      </MenuPanel>
    </Menu.Root>
  );
}
