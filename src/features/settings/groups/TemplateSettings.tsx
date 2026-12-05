import { useT } from "../../i18n/i18n";
import { useVaultSession } from "../../vault/vault-session";
import { SettingSuggestText } from "../../../ui/controls";
import { useVaultSetting, useVaultTree } from "../use-vault-setting";
import { Row, Rows } from "./SettingsRows";

/**
 * The settings of the module of templates: the folder they are kept in,
 * whose notes are offered as the template of the daily notes. A setting
 * of the open vault, which travels with it, as in `.carbon/config.json`.
 * A group of its own while the module is on.
 */
export function TemplateSettings() {
  const t = useT();
  const { vault } = useVaultSession();
  const [folder, set] = useVaultSetting(
    vault,
    (v) => v.templates.folder(),
    (v, value) => v.templates.setFolder(value),
    "the folder of templates",
  );
  const { folders } = useVaultTree(vault);
  if (vault === null) {
    return <p className="px-1 text-faint">{t("templates.noVault")}</p>;
  }
  if (folder === null) return null;
  return (
    <Rows>
      <Row label={t("templates.folder")}>
        <SettingSuggestText
          label={t("templates.folder")}
          value={folder}
          suggestions={folders}
          // The root, offered whatever is typed.
          pinned={["/"]}
          placeholder="/"
          onChange={set}
        />
      </Row>
    </Rows>
  );
}
