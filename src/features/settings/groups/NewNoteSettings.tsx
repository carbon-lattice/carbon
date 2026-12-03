import type { NewNoteLocation } from "@carbon-lattice/core";
import { useT, type MessageKey } from "../../i18n/i18n";
import { useVaultSession } from "../../vault/vault-session";
import { SettingSelect, SettingSuggestText } from "../../../ui/controls";
import { useVaultFolders, useVaultSetting } from "../use-vault-setting";
import { Row, Rows } from "./SettingsRows";

type NewNotePlace = NewNoteLocation["kind"];

const PLACES: readonly { value: NewNotePlace; label: MessageKey }[] = [
  { value: "root", label: "settings.newNotes.root" },
  { value: "folder", label: "settings.newNotes.folder" },
  { value: "noteFolder", label: "settings.newNotes.noteFolder" },
];

/**
 * Where a new note goes when no folder is chosen for it: by the button
 * above the file tree, from the quick switcher, by a link to a note that
 * is not there. A setting of the open vault, which travels with it, as in
 * `.carbon/config.json`. Shown while a vault is open.
 */
export function NewNoteSettings() {
  const t = useT();
  const { vault } = useVaultSession();
  const [location, set] = useVaultSetting(
    vault,
    (v) => v.notes.newNoteLocation(),
    (v, value) => v.notes.setNewNoteLocation(value),
    "where new notes go",
  );
  const folders = useVaultFolders(vault);
  if (location === null) return null;
  return (
    <Rows title={t("settings.newNotes")}>
      <Row label={t("settings.newNotes.place")}>
        <SettingSelect
          label={t("settings.newNotes.place")}
          value={location.kind}
          items={PLACES.map(({ value, label }) => ({ value, label: t(label) }))}
          onChange={(place) =>
            set(
              place === "folder"
                ? { kind: place, folder: "" }
                : { kind: place },
            )
          }
        />
      </Row>
      {location.kind === "folder" && (
        <Row label={t("settings.newNotes.folderPath")}>
          <SettingSuggestText
            label={t("settings.newNotes.folderPath")}
            value={location.folder}
            suggestions={folders}
            // The root, offered whatever is typed.
            pinned={["/"]}
            onChange={(folder) => set({ kind: "folder", folder })}
          />
        </Row>
      )}
    </Rows>
  );
}
