import { ATTACHMENTS_FOLDER } from "@carbon-lattice/core";
import { useT, type MessageKey } from "../../i18n/i18n";
import { useVaultSession } from "../../vault/vault-session";
import {
  SettingSelect,
  SettingSuggestText,
  SettingText,
} from "../../../ui/controls";
import {
  ATTACHMENT_PLACES,
  locationFor,
  type AttachmentPlace,
} from "../attachment-location";
import { useVaultFolders, useVaultSetting } from "../use-vault-setting";
import { Row, Rows } from "./SettingsRows";

const PLACE_LABELS: Record<AttachmentPlace, MessageKey> = {
  root: "settings.attachments.root",
  folder: "settings.attachments.folder",
  noteFolder: "settings.attachments.noteFolder",
  noteSubfolder: "settings.attachments.noteSubfolder",
};

/**
 * Where files pasted or dropped into a note are saved: a setting of the
 * open vault, which travels with it, as in `.carbon/config.json`. Shown
 * while a vault is open.
 */
export function AttachmentSettings() {
  const t = useT();
  const { vault } = useVaultSession();
  const [location, set] = useVaultSetting(
    vault,
    (v) => v.attachments.location(),
    (v, value) => v.attachments.setLocation(value),
    "where attachments go",
  );
  const folders = useVaultFolders(vault);
  if (location === null) return null;
  return (
    <Rows title={t("settings.attachments")}>
      <Row label={t("settings.attachments.place")}>
        <SettingSelect
          label={t("settings.attachments.place")}
          value={location.kind}
          items={ATTACHMENT_PLACES.map((place) => ({
            value: place,
            label: t(PLACE_LABELS[place]),
          }))}
          onChange={(place) => set(locationFor(place, location))}
        />
      </Row>
      {location.kind === "folder" && (
        <Row label={t("settings.attachments.folderPath")}>
          <SettingSuggestText
            label={t("settings.attachments.folderPath")}
            value={location.folder}
            suggestions={folders}
            // The root, offered whatever is typed.
            pinned={["/"]}
            placeholder={ATTACHMENTS_FOLDER}
            onChange={(folder) => set({ kind: "folder", folder })}
          />
        </Row>
      )}
      {location.kind === "noteSubfolder" && (
        <Row label={t("settings.attachments.subfolder")}>
          <SettingText
            label={t("settings.attachments.subfolder")}
            value={location.folder}
            placeholder={ATTACHMENTS_FOLDER}
            onChange={(folder) => set({ kind: "noteSubfolder", folder })}
          />
        </Row>
      )}
    </Rows>
  );
}
