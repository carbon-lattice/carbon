import type { NotePath } from "../types";
import { CONFIG_FILE, readVaultConfig, writeVaultConfig } from "./config";
import { formatDate } from "./date-format";
import type { VaultContext } from "./entries";
import type { Notes } from "./notes";
import { normalizePath } from "./path";

/**
 * The settings of the templates, a setting of the vault: the folder they
 * are kept in, from the root ("" for the root itself), and the formats
 * `{{date}}` and `{{time}}` are written by (`formatDate`).
 */
export interface TemplateSettings {
  folder: string;
  dateFormat: string;
  timeFormat: string;
}

export const DEFAULT_TEMPLATE_SETTINGS: TemplateSettings = {
  folder: "",
  dateFormat: "YYYY-MM-DD",
  timeFormat: "HH:mm",
};

/** The key of the settings in `.carbon/config.json`. */
const CONFIG_KEY = "templates";

/**
 * The templates of a vault: notes that others start from, kept in a
 * folder of their own, a setting of the vault (ARCHITECTURE.md, 4.1).
 */
export class Templates {
  constructor(
    private readonly context: Pick<VaultContext, "root" | "fs" | "own">,
    private readonly notes: Pick<Notes, "read">,
  ) {}

  /**
   * The settings of the templates, as `.carbon/config.json` says: read
   * each time, so a change made by hand or on another device counts at
   * once.
   */
  async settings(): Promise<TemplateSettings> {
    const config = await readVaultConfig(this.context.root, this.context.fs);
    return parseTemplateSettings(config[CONFIG_KEY]);
  }

  /** Sets the settings of the templates, in `.carbon/config.json`. */
  async setSettings(settings: TemplateSettings): Promise<void> {
    const { root, fs, own } = this.context;
    await writeVaultConfig(root, fs, CONFIG_KEY, settings);
    await own.wrote(`${root}/${CONFIG_FILE}`);
  }

  /** The folder of the templates, from the root ("" for the root). */
  async folder(): Promise<string> {
    return (await this.settings()).folder;
  }

  /** Sets the folder of the templates, the other settings kept. */
  async setFolder(folder: string): Promise<void> {
    await this.setSettings({ ...(await this.settings()), folder });
  }

  /**
   * The text of the template `template` (a path of the vault, ".md" may
   * be left out) for the note at `note` made or filled in at `date`, its
   * fields filled in (`fillTemplate`). Rejects if it cannot be read.
   */
  async render(template: string, note: NotePath, date: Date): Promise<string> {
    const name = template.trim();
    const file = /\.md$/i.test(name) ? name : `${name}.md`;
    const text = await this.notes.read(normalizePath(file) ?? file);
    return fillTemplate(text, note, date, await this.settings());
  }
}

/**
 * The fields of a template filled in for the note at `path` made at
 * `date`: `{{title}}` its name, `{{date}}` and `{{time}}` written by the
 * formats of `settings`.
 */
export function fillTemplate(
  text: string,
  path: NotePath,
  date: Date,
  settings: Pick<TemplateSettings, "dateFormat" | "timeFormat">,
): string {
  const title = (path.split("/").pop() ?? path).replace(/\.md$/i, "");
  return text
    .replaceAll("{{date}}", formatDate(settings.dateFormat, date))
    .replaceAll("{{time}}", formatDate(settings.timeFormat, date))
    .replaceAll("{{title}}", title);
}

/** The settings as stored, each one missing or wrong as by default. */
function parseTemplateSettings(value: unknown): TemplateSettings {
  const stored =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  // A format left empty writes nothing: the default one instead.
  const format = (key: "dateFormat" | "timeFormat") => {
    const got = stored[key];
    return typeof got === "string" && got.trim() !== ""
      ? got
      : DEFAULT_TEMPLATE_SETTINGS[key];
  };
  const folder = stored.folder;
  return {
    folder: typeof folder === "string" ? (normalizePath(folder) ?? "") : "",
    dateFormat: format("dateFormat"),
    timeFormat: format("timeFormat"),
  };
}
