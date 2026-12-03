import { useT } from "../../i18n/i18n";
import {
  HISTORY_INTERVALS,
  HISTORY_KEEP_DAYS,
  historyEnabledPreference,
  historyIntervalPreference,
  historyKeepDaysPreference,
} from "../../history/history-options";
import { SettingSelect, SettingSwitch } from "../../../ui/controls";
import { VersionsIcon, type IconComponent } from "../../../ui/icons";
import { Row, Rows } from "./SettingsRows";
import type { ReactNode } from "react";

/**
 * The modules: parts of the app that can be turned off, each a block of
 * its own, its switch at the top and its settings under it while it is
 * on. The history of versions, for a start.
 */
export function ModuleSettings() {
  return <HistoryModule />;
}

/** The history of the versions of the notes (ADR-037). */
function HistoryModule() {
  const t = useT();
  const enabled = historyEnabledPreference.use();
  const interval = historyIntervalPreference.use();
  const keepDays = historyKeepDaysPreference.use();
  return (
    <Module
      name={t("modules.history")}
      about={t("modules.history.about")}
      icon={VersionsIcon}
      enabled={enabled}
      onEnabled={historyEnabledPreference.set}
    >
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
    </Module>
  );
}

/**
 * A module: its icon, name and what it does, with the switch that turns
 * it on and off, and its own settings below while it is on.
 */
function Module({
  name,
  about,
  icon: ModuleIcon,
  enabled,
  onEnabled,
  children,
}: {
  name: string;
  about: string;
  icon: IconComponent;
  enabled: boolean;
  onEnabled: (enabled: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Rows>
      <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
        <ModuleIcon className="size-5 shrink-0 text-muted" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium">{name}</span>
          <span className="text-small text-faint">{about}</span>
        </div>
        <SettingSwitch label={name} checked={enabled} onChange={onEnabled} />
      </div>
      {enabled && children}
    </Rows>
  );
}
