import { type ComponentPropsWithRef, type CSSProperties } from "react";
import { useT, type MessageKey } from "../../i18n/i18n";
import { THEMES, themePreference, type Theme } from "../../theme/use-theme";
import {
  ACCENT_SWATCHES,
  accentLinksPreference,
  accentPreference,
  DEFAULT_ACCENT,
  recentAccentsPreference,
  rememberAccent,
} from "../../theme/accent";
import { ColorPicker } from "../../../ui/ColorPicker";
import { ZOOM_LEVELS, zoomPreference } from "../../zoom/use-zoom";
import { Tooltip } from "../../../ui/Tooltip";
import { SettingSelect, SettingSwitch } from "../../../ui/controls";
import {
  hiddenToolsPreference,
  setToolShown,
  TOOLBAR_TOOLS,
  toolbarPreference,
  useToolOrder,
} from "../toolbar";
import { Row, Rows, ResetButton } from "./SettingsRows";
import { FontSettings } from "./FontSettings";
import { NoteTextSettings } from "./NoteTextSettings";
import type { SystemFont } from "../fonts";
import { dailyNotesEnabledPreference } from "../../daily-notes/daily-note-options";
import { layoutsEnabledPreference } from "../../workspace/layouts/layout-options";
import { OPEN_LAYOUTS } from "../../workspace/layouts/use-layouts";
import { OPEN_DAILY_NOTE } from "../../daily-notes/use-daily-note";
import { uniqueNoteEnabledPreference } from "../../unique-note/unique-note-options";
import { NEW_UNIQUE_NOTE } from "../../unique-note/use-unique-note";

const THEME_LABELS: Record<Theme, MessageKey> = {
  system: "settings.theme.system",
  light: "settings.theme.light",
  dark: "settings.theme.dark",
};

/**
 * How the app looks: the theme, the accent and the zoom, the fonts, the
 * text of a note, the toolbar and its buttons.
 */
export function AppearanceSettings({
  listFonts,
}: {
  /** The font families of the system, offered for the fonts. */
  listFonts: (() => Promise<readonly SystemFont[]>) | undefined;
}) {
  const t = useT();
  const theme = themePreference.use();
  const zoom = zoomPreference.use();
  const accentLinks = accentLinksPreference.use();
  const toolbar = toolbarPreference.use();
  const hiddenTools = hiddenToolsPreference.use();
  // In the order they stand on the toolbar.
  const order = useToolOrder();
  // The tools of a module turned off are left out.
  const dailyNotes = dailyNotesEnabledPreference.use();
  const uniqueNote = uniqueNoteEnabledPreference.use();
  const layouts = layoutsEnabledPreference.use();
  const off = (id: string) =>
    (!dailyNotes && id === OPEN_DAILY_NOTE) ||
    (!uniqueNote && id === NEW_UNIQUE_NOTE) ||
    (!layouts && id === OPEN_LAYOUTS);
  const tools = order.flatMap((id) =>
    TOOLBAR_TOOLS.filter((tool) => tool.id === id && !off(id)),
  );
  return (
    <>
      <Rows>
        <Row label={t("settings.theme")}>
          <SettingSelect
            label={t("settings.theme")}
            value={theme}
            items={THEMES.map((value) => ({
              value,
              label: t(THEME_LABELS[value]),
            }))}
            onChange={themePreference.set}
          />
        </Row>
        <Row label={t("settings.accent")}>
          <AccentPicker />
        </Row>
        <Row label={t("settings.accentLinks")}>
          <SettingSwitch
            label={t("settings.accentLinks")}
            checked={accentLinks}
            onChange={accentLinksPreference.set}
          />
        </Row>
        <Row label={t("settings.zoom")}>
          <SettingSelect
            label={t("settings.zoom")}
            value={zoom}
            items={ZOOM_LEVELS.map((level) => ({
              value: level,
              label: `${Math.round(level * 100)}%`,
            }))}
            onChange={zoomPreference.set}
          />
        </Row>
        <Row label={t("shell.toolbar")}>
          <SettingSwitch
            label={t("shell.toolbar")}
            checked={toolbar}
            onChange={toolbarPreference.set}
          />
        </Row>
      </Rows>
      <FontSettings listFonts={listFonts} />
      <NoteTextSettings />
      {/* The same as the right-click menu of the toolbar. */}
      <Rows title={t("settings.toolbarButtons")}>
        {tools.map((tool) => (
          <Row key={tool.id} label={t(tool.label)}>
            <SettingSwitch
              label={t(tool.label)}
              checked={!hiddenTools.includes(tool.id)}
              onChange={(shown) => setToolShown(tool.id, shown)}
            />
          </Row>
        ))}
      </Rows>
    </>
  );
}

/**
 * The accent color: the default teal, a few others, one of the user's own
 * from the color picker, and a reset to the default.
 */
function AccentPicker() {
  const t = useT();
  const accent = accentPreference.use();
  const recent = recentAccentsPreference.use();
  const custom =
    accent !== null && !ACCENT_SWATCHES.some((s) => s.color === accent);
  return (
    <div className="flex items-center gap-2.5">
      <AccentSwatch
        label={t("settings.accent.teal")}
        color="var(--cb-accent-default)"
        ring={accent === null ? "var(--cb-accent-default)" : null}
        onClick={accentPreference.reset}
      />
      {ACCENT_SWATCHES.map((swatch) => (
        <AccentSwatch
          key={swatch.color}
          label={t(swatch.label)}
          color={swatch.color}
          ring={accent === swatch.color ? swatch.color : null}
          onClick={() => accentPreference.set(swatch.color)}
        />
      ))}
      <ColorPicker
        label={t("settings.accent")}
        value={accent ?? DEFAULT_ACCENT}
        onChange={accentPreference.set}
        recent={recent}
        onPicked={rememberAccent}
      >
        <AccentSwatch
          label={t("settings.accent.custom")}
          color={
            custom
              ? accent
              : "conic-gradient(#f43f5e, #f59e0b, #22c55e, #06b6d4, #6366f1, #d946ef, #f43f5e)"
          }
          ring={custom ? accent : null}
        />
      </ColorPicker>
      <ResetButton
        label={t("settings.accent.reset")}
        disabled={accent === null}
        onReset={accentPreference.reset}
      />
    </div>
  );
}

/** A round swatch; the chosen one has a ring of its color around it. */
const SWATCH_CLASS =
  "block size-5 shrink-0 rounded-full ring-2 ring-offset-2 ring-offset-bg outline-none";

/**
 * One swatch of the accent row, filled with `color`, with a ring of
 * `ring` around it when given. Other props go to its button: the one of
 * the color picker opens it.
 */
function AccentSwatch({
  label,
  color,
  ring,
  ...props
}: {
  label: string;
  color: string;
  ring: string | null;
} & ComponentPropsWithRef<"button">) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        {...props}
        className={SWATCH_CLASS}
        style={
          {
            background: color,
            "--tw-ring-color": ring ?? "transparent",
          } as CSSProperties
        }
      />
    </Tooltip>
  );
}
