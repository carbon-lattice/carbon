import { useT } from "../../i18n/i18n";
import {
  HISTORY_INTERVALS,
  HISTORY_KEEP_DAYS,
  historyIntervalPreference,
  historyKeepDaysPreference,
} from "../../history/history-options";
import { SettingSelect } from "../../../ui/controls";
import { Row, Rows } from "./SettingsRows";

/**
 * The settings of the module of the history of versions (ADR-037): how
 * often a note keeps a version, and for how long. A group of its own
 * while the module is on.
 */
export function HistorySettings() {
  const t = useT();
  const interval = historyIntervalPreference.use();
  const keepDays = historyKeepDaysPreference.use();
  return (
    <Rows>
      <Row label={t("settings.historyInterval")}>
        <SettingSelect
          label={t("settings.historyInterval")}
          value={interval}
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
          value={keepDays}
          items={HISTORY_KEEP_DAYS.map((days) => ({
            value: days,
            label: t("settings.days", { count: days }),
          }))}
          onChange={historyKeepDaysPreference.set}
        />
      </Row>
    </Rows>
  );
}
