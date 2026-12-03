import { DRAFTS_FOLDER } from "@carbon-lattice/core";
import type { Translate } from "../i18n/i18n";
import { parentOf } from "../../lib/paths";

/**
 * Where an entry is, for a line under its name: its folder, the vault
 * root, or the drafts with the folder inside them.
 */
export function placeOf(path: string, t: Translate): string {
  const folder = parentOf(path);
  if (folder === DRAFTS_FOLDER) return t("shell.drafts");
  if (folder.startsWith(`${DRAFTS_FOLDER}/`)) {
    return `${t("shell.drafts")}/${folder.slice(DRAFTS_FOLDER.length + 1)}`;
  }
  return folder === "" ? t("trash.root") : folder;
}
