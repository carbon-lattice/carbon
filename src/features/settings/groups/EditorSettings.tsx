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
import {
  HISTORY_INTERVALS,
  HISTORY_KEEP_DAYS,
  historyIntervalPreference,
  historyKeepDaysPreference,
} from "../../history/history-options";

/**
 * How the editor behaves: the mode to start in, Tab, the focus; and how
 * often the history of a note keeps a version, and for how long.
 */
export function EditorSettings() {
  const t = useT();
  const startMode = startModePreference.use();
  const indent = indentPreference.use();
  const focusOnOpen = focusOnOpenPreference.use();
  const syncName = syncNameWithHeadingPreference.use();
  const historyInterval = historyIntervalPreference.use();
  const historyKeepDays = historyKeepDaysPreference.use();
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
      <Rows>
        <Row label={t("settings.historyInterval")}>
          <SettingSelect
            label={t("settings.historyInterval")}
            value={historyInterval}
            items={HISTORY_INTERVALS.map((minutes) => ({
              value: minutes,
              label: t("settings.minutes", { count: minutes }),
            }))}
            onChange={historyIntervalPreference.set}
          />
        </Row>
        <Row label={t("settings.historyKeep")}>
          <SettingSelect
            label={t("settings.historyKeep")}
            value={historyKeepDays}
            items={HISTORY_KEEP_DAYS.map((days) => ({
              value: days,
              label: t("settings.days", { count: days }),
            }))}
            onChange={historyKeepDaysPreference.set}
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
