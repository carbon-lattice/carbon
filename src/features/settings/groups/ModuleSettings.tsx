import { useT } from "../../i18n/i18n";
import { historyEnabledPreference } from "../../history/history-options";
import { templatesEnabledPreference } from "../../templates/template-options";
import { dailyNotesEnabledPreference } from "../../daily-notes/daily-note-options";
import { graphEnabledPreference } from "../../graph/graph-options";
import { SettingSwitch } from "../../../ui/controls";
import { Tooltip } from "../../../ui/Tooltip";
import {
  DailyNoteIcon,
  GraphIcon,
  SlidersIcon,
  TemplatesIcon,
  VersionsIcon,
  type IconComponent,
} from "../../../ui/icons";
import { Rows } from "./SettingsRows";
import type { SettingsGroup } from "./settings-groups";

/**
 * The modules: parts of the app that can be turned off, one row each with
 * its switch, and while it is on a button to its settings, a group of
 * their own in the column (`MODULE_GROUPS`). The history of versions, for
 * a start, the graph, the daily notes and the templates. A module with no
 * settings, as the graph, has no button.
 */
export function ModuleSettings({
  onShow,
}: {
  /** Shows the group of settings of a module. */
  onShow: (group: SettingsGroup) => void;
}) {
  const t = useT();
  const history = historyEnabledPreference.use();
  const graph = graphEnabledPreference.use();
  const dailyNotes = dailyNotesEnabledPreference.use();
  const templates = templatesEnabledPreference.use();
  return (
    <Rows>
      <Module
        name={t("modules.history")}
        about={t("modules.history.about")}
        icon={VersionsIcon}
        enabled={history}
        onEnabled={historyEnabledPreference.set}
        onSettings={() => onShow("history")}
      />
      <Module
        name={t("modules.graph")}
        about={t("modules.graph.about")}
        icon={GraphIcon}
        enabled={graph}
        onEnabled={graphEnabledPreference.set}
      />
      <Module
        name={t("modules.dailyNotes")}
        about={t("modules.dailyNotes.about")}
        icon={DailyNoteIcon}
        enabled={dailyNotes}
        onEnabled={dailyNotesEnabledPreference.set}
        onSettings={() => onShow("dailyNotes")}
      />
      <Module
        name={t("modules.templates")}
        about={t("modules.templates.about")}
        icon={TemplatesIcon}
        enabled={templates}
        onEnabled={templatesEnabledPreference.set}
        onSettings={() => onShow("templates")}
      />
    </Rows>
  );
}

/**
 * A module: its icon, name and what it does, the button to its settings
 * while it is on, if it has any, and the switch that turns it on and off.
 */
function Module({
  name,
  about,
  icon: ModuleIcon,
  enabled,
  onEnabled,
  onSettings,
}: {
  name: string;
  about: string;
  icon: IconComponent;
  enabled: boolean;
  onEnabled: (enabled: boolean) => void;
  onSettings?: () => void;
}) {
  const t = useT();
  const settingsLabel = t("modules.settings", { name });
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
      <ModuleIcon className="size-5 shrink-0 text-muted" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{name}</span>
        <span className="text-small text-faint">{about}</span>
      </div>
      {enabled && onSettings !== undefined && (
        <Tooltip label={settingsLabel}>
          <button
            type="button"
            aria-label={settingsLabel}
            // Framed as the controls of the settings beside it.
            className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line-strong bg-panel text-muted outline-none hover:bg-raise hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong"
            onClick={onSettings}
          >
            <SlidersIcon className="size-4.5" />
          </button>
        </Tooltip>
      )}
      <SettingSwitch label={name} checked={enabled} onChange={onEnabled} />
    </div>
  );
}
