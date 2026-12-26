import type { Vault } from "@carbon-lattice/core";
import { t } from "../i18n/i18n";
import { fileTypeOf } from "./media-file";

/** A file is held in memory while it is shown: a larger one is not. */
const LARGEST_MB = 500;

/**
 * Reads a file of the vault to show it. Rejects, in words for the user, a
 * file too large to hold in memory.
 */
export async function readMedia(
  vault: Vault,
  path: string,
): Promise<Uint8Array> {
  if ((await vault.attachments.size(path)) > LARGEST_MB * 1024 * 1024) {
    throw new Error(t("media.tooLarge", { size: LARGEST_MB }));
  }
  return vault.attachments.read(path);
}

/** The same as an address the page can show, to be revoked once not used. */
export async function mediaUrl(vault: Vault, path: string): Promise<string> {
  const bytes = await readMedia(vault, path);
  const type = fileTypeOf(path)?.type ?? "application/octet-stream";
  return URL.createObjectURL(new Blob([bytes.slice()], { type }));
}
