import {
  DEFAULT_DAILY_NOTE_SETTINGS,
  dailyNotePath,
} from "@carbon-lattice/core";
import { useT } from "../../i18n/i18n";
import { useVaultSession } from "../../vault/vault-session";
import { SettingSuggestText, SettingText } from "../../../ui/controls";
import { useVaultSetting, useVaultTree } from "../use-vault-setting";
import { Row, Rows } from "./SettingsRows";

/**
 * How the daily notes are kept: their folder, the format of the date they
 * are named by, with today's note as an example; the note they start
 * from is in the settings of the templates (`TemplateSettings`). A setting of the open vault, which travels with it, as in
 * `.carbon/config.json`. Shown while a vault is open.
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
  const { folders } = useVaultTree(vault);
  if (settings === null) return null;
  return (
    <Rows title={t("settings.dailyNotes")}>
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
    </Rows>
  );
}
