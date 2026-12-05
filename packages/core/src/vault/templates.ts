import { CONFIG_FILE, readVaultConfig, writeVaultConfig } from "./config";
import type { VaultContext } from "./entries";
import { normalizePath } from "./path";

/** The key of the settings in `.carbon/config.json`. */
const CONFIG_KEY = "templates";

/**
 * The templates of a vault: notes that others start from, kept in a
 * folder of their own, a setting of the vault (ARCHITECTURE.md, 4.1).
 */
export class Templates {
  constructor(
    private readonly context: Pick<VaultContext, "root" | "fs" | "own">,
  ) {}

  /**
   * The folder of the templates, from the root ("" for the root itself,
   * until set), as `.carbon/config.json` says: read each time, so a
   * change made by hand or on another device counts at once.
   */
  async folder(): Promise<string> {
    const config = await readVaultConfig(this.context.root, this.context.fs);
    const stored = config[CONFIG_KEY];
    const folder =
      typeof stored === "object" && stored !== null
        ? (stored as Record<string, unknown>).folder
        : undefined;
    return typeof folder === "string" ? (normalizePath(folder) ?? "") : "";
  }

  /** Sets the folder of the templates, in `.carbon/config.json`. */
  async setFolder(folder: string): Promise<void> {
    const { root, fs, own } = this.context;
    await writeVaultConfig(root, fs, CONFIG_KEY, { folder });
    await own.wrote(`${root}/${CONFIG_FILE}`);
  }
}
