import { useT } from "../../i18n/i18n";
import {
  INDENTS,
  indentPreference,
  START_MODES,
  startModePreference,
  focusOnOpenPreference,
  syncNameWithHeadingPreference,
} from "../editor-options";
import { SettingSelect, SettingSwitch } from "../../../ui/controls";
import { Row, Rows } from "./SettingsRows";

/**
 * How the editor behaves: the mode to start in, Tab, the focus, the name
 * following the heading.
 */
export function EditorSettings() {
  const t = useT();
  const startMode = startModePreference.use();
  const indent = indentPreference.use();
  const focusOnOpen = focusOnOpenPreference.use();
  const syncName = syncNameWithHeadingPreference.use();
  return (
    <>
      <Rows>
        <Row label={t("settings.startMode")}>
          <SettingSelect
            label={t("settings.startMode")}
            value={startMode}
            items={START_MODES.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={startModePreference.set}
          />
        </Row>
        <Row label={t("settings.indent")}>
          <SettingSelect
            label={t("settings.indent")}
            value={indent}
            items={INDENTS.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onChange={indentPreference.set}
          />
        </Row>
        <Row label={t("settings.focusOnOpen")}>
          <SettingSwitch
            label={t("settings.focusOnOpen")}
            checked={focusOnOpen}
            onChange={focusOnOpenPreference.set}
          />
        </Row>
        <Row label={t("settings.syncNameWithHeading")}>
          <SettingSwitch
            label={t("settings.syncNameWithHeading")}
            checked={syncName}
            onChange={syncNameWithHeadingPreference.set}
          />
        </Row>
      </Rows>
    </>
  );
}

/**
 * The three fonts: of the interface, of the note text, and the monospace
 * one, for code and for note text set to monospace.
 */
