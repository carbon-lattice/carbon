import { useT } from "../../i18n/i18n";
import { useVaultSession } from "../../vault/vault-session";
import { SettingSuggestText } from "../../../ui/controls";
import { useVaultSetting, useVaultTree } from "../use-vault-setting";
import { Row, Rows } from "./SettingsRows";

/**
 * The settings of the module of templates: the note a daily note starts
 * from, its `{{date}}` and `{{title}}` filled in. A setting of the open
 * vault, kept with the daily notes in `.carbon/config.json`. A group of
 * its own while the module is on.
 */
export function TemplateSettings() {
  const t = useT();
  const { vault } = useVaultSession();
  const [settings, set] = useVaultSetting(
    vault,
    (v) => v.dailyNotes.settings(),
    (v, value) => v.dailyNotes.setSettings(value),
    "how daily notes are kept",
  );
  const { notes } = useVaultTree(vault);
  if (vault === null) {
    return <p className="px-1 text-faint">{t("templates.noVault")}</p>;
  }
  if (settings === null) return null;
  const templates = notes.map((path) => path.replace(/\.md$/i, ""));
  return (
    <Rows>
      <Row label={t("templates.dailyNote")} hint={t("templates.fields")}>
        <SettingSuggestText
          label={t("templates.dailyNote")}
          value={settings.template}
          suggestions={templates}
          placeholder={t("templates.none")}
          onChange={(template) => set({ ...settings, template })}
        />
      </Row>
    </Rows>
  );
}
