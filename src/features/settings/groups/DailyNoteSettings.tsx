import {
  DEFAULT_DAILY_NOTE_SETTINGS,
  dailyNotePath,
} from "@carbon-lattice/core";
import { isWithin } from "../../../lib/paths";
import { useT } from "../../i18n/i18n";
import { templatesEnabledPreference } from "../../templates/template-options";
import { useVaultSession } from "../../vault/vault-session";
import { SettingSuggestText, SettingText } from "../../../ui/controls";
import { useVaultSetting, useVaultTree } from "../use-vault-setting";
import { Row, Rows } from "./SettingsRows";

/**
 * The settings of the module of daily notes, how they are kept: their folder, the format of the date they
 * are named by, with today's note as an example, and, while the module
 * of templates is on, the note they start from, one of the folder of
 * templates. A setting of the open vault, which travels with it, as in
 * `.carbon/config.json`. A group of its own while the module is on.
 */
export function DailyNoteSettings() {
  const t = useT();
  const { vault } = useVaultSession();
  const [settings, set] = useVaultSetting(
    vault,
    (v) => v.dailyNotes.settings(),
    (v, value) => v.dailyNotes.setSettings(value),
    "how daily notes are kept",
  );
  const templatesEnabled = templatesEnabledPreference.use();
  const [templateFolder] = useVaultSetting(
    vault,
    (v) => v.templates.folder(),
    (v, value) => v.templates.setFolder(value),
    "the folder of templates",
  );
  const { folders, notes } = useVaultTree(vault);
  if (vault === null) {
    return <p className="px-1 text-faint">{t("modules.noVault")}</p>;
  }
  if (settings === null) return null;
  const templates = notes
    .filter((path) => isWithin(path, templateFolder ?? ""))
    .map((path) => path.replace(/\.md$/i, ""));
  return (
    <Rows>
      <Row label={t("settings.dailyNotes.folder")}>
        <SettingSuggestText
          label={t("settings.dailyNotes.folder")}
          value={settings.folder}
          suggestions={folders}
          // The root, offered whatever is typed.
          pinned={["/"]}
          placeholder="/"
          onChange={(folder) => set({ ...settings, folder })}
        />
      </Row>
      <Row
        label={t("settings.dailyNotes.format")}
        hint={t("settings.dailyNotes.today", {
          path: dailyNotePath(settings, new Date()),
        })}
      >
        <SettingText
          label={t("settings.dailyNotes.format")}
          value={settings.format}
          placeholder={DEFAULT_DAILY_NOTE_SETTINGS.format}
          onChange={(format) => set({ ...settings, format })}
        />
      </Row>
      {templatesEnabled && (
        <Row
          label={t("settings.dailyNotes.template")}
          hint={t("settings.dailyNotes.templateFields")}
        >
          <SettingSuggestText
            label={t("settings.dailyNotes.template")}
            value={settings.template}
            suggestions={templates}
            placeholder={t("settings.dailyNotes.noTemplate")}
            onChange={(template) => set({ ...settings, template })}
          />
        </Row>
      )}
    </Rows>
  );
}
