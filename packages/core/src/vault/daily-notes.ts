import type { NotePath } from "../types";
import { VaultError } from "../errors";
import { CONFIG_FILE, readVaultConfig, writeVaultConfig } from "./config";
import type { VaultContext } from "./entries";
import type { Notes } from "./notes";
import { normalizePath, resolveNewInVault } from "./path";

/**
 * How the daily notes of a vault are kept, a setting of the vault: in
 * `folder` (from the root, "" or "/" for the root itself), named by the
 * day as `format` writes it (`formatDay`), and starting with the text of
 * the note `template` when one is given.
 */
export interface DailyNoteSettings {
  folder: string;
  format: string;
  template: string;
}

export const DEFAULT_DAILY_NOTE_SETTINGS: DailyNoteSettings = {
  folder: "",
  format: "YYYY-MM-DD",
  template: "",
};

/** The key of the settings in `.carbon/config.json`. */
const CONFIG_KEY = "dailyNotes";

/** What a daily note opened is, and whether it was made just now. */
export interface DailyNote {
  path: NotePath;
  created: boolean;
}

/**
 * The daily notes: one note a day, named by its date, made the first time
 * that day's note is opened (ARCHITECTURE.md, section 4.1).
 */
export class DailyNotes {
  constructor(
    private readonly context: Pick<VaultContext, "root" | "fs" | "own">,
    private readonly notes: Notes,
  ) {}

  /**
   * How daily notes are kept, as `.carbon/config.json` says: read each
   * time, so a change made by hand or on another device counts at once.
   */
  async settings(): Promise<DailyNoteSettings> {
    const config = await readVaultConfig(this.context.root, this.context.fs);
    return parseDailyNoteSettings(config[CONFIG_KEY]);
  }

  /** Sets how daily notes are kept, in `.carbon/config.json`. */
  async setSettings(settings: DailyNoteSettings): Promise<void> {
    const { root, fs, own } = this.context;
    await writeVaultConfig(root, fs, CONFIG_KEY, settings);
    await own.wrote(`${root}/${CONFIG_FILE}`);
  }

  /** The path of the daily note of the day `day`. */
  async pathFor(day: Date): Promise<NotePath> {
    return dailyNotePath(await this.settings(), day);
  }

  /**
   * The daily note of the day `day`, made if it is not there yet: with
   * the text of the template, its `{{date}}` and `{{title}}` filled in, or
   * as any new note starts without one. A template that cannot be read is
   * left out, as the template at all with `template: false` (the module of
   * templates turned off). Rejects if the note cannot be made.
   */
  async open(
    day: Date,
    { template = true }: { template?: boolean } = {},
  ): Promise<DailyNote> {
    const settings = await this.settings();
    const path = dailyNotePath(settings, day);
    const { root, fs } = this.context;
    if (await fs.exists(resolveNewInVault(root, path))) {
      return { path, created: false };
    }
    const text = template
      ? await this.templateText(settings, path, day)
      : undefined;
    try {
      await this.notes.create(path, text);
    } catch (error) {
      // Made in the meantime, by a sync tool or another window.
      if (error instanceof VaultError && error.code === "alreadyExists") {
        return { path, created: false };
      }
      throw error;
    }
    return { path, created: true };
  }

  private async templateText(
    settings: DailyNoteSettings,
    path: NotePath,
    day: Date,
  ): Promise<string | undefined> {
    const name = settings.template.trim();
    if (name === "") return undefined;
    const template = /\.md$/i.test(name) ? name : `${name}.md`;
    try {
      const text = await this.notes.read(normalizePath(template) ?? template);
      return fillTemplate(text, path, day);
    } catch {
      return undefined;
    }
  }
}

/**
 * `day` written as `format` says: YYYY the year, YY its last two digits,
 * MM and M the month, DD and D the day of the month, with and without a
 * zero before a single digit. What is in [brackets] is written as it is,
 * the brackets left out; anything else too. A "/" makes folders, as
 * "YYYY/MM/YYYY-MM-DD".
 */
export function formatDay(format: string, day: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const year = String(day.getFullYear());
  const tokens: Record<string, string> = {
    YYYY: year,
    YY: year.slice(-2),
    MM: two(day.getMonth() + 1),
    M: String(day.getMonth() + 1),
    DD: two(day.getDate()),
    D: String(day.getDate()),
  };
  return format.replace(
    /\[([^\]]*)\]|YYYY|YY|MM|M|DD|D/g,
    (token, literal: string | undefined) => literal ?? tokens[token] ?? token,
  );
}

/**
 * The path of the daily note of `day` by `settings`. A format that gives
 * nothing, or climbs out of the vault, falls back to the default one.
 */
export function dailyNotePath(
  settings: DailyNoteSettings,
  day: Date,
): NotePath {
  const folder = normalizePath(settings.folder) ?? "";
  const name =
    normalizePath(formatDay(settings.format, day)) ??
    formatDay(DEFAULT_DAILY_NOTE_SETTINGS.format, day);
  return `${folder === "" ? "" : `${folder}/`}${name}.md`;
}

/** `{{date}}` and `{{title}}` of a template, filled in for a note. */
function fillTemplate(text: string, path: NotePath, day: Date): string {
  const title = (path.split("/").pop() ?? path).replace(/\.md$/i, "");
  return text
    .replaceAll("{{date}}", formatDay("YYYY-MM-DD", day))
    .replaceAll("{{title}}", title);
}

/** The settings as stored, each one missing or wrong as by default. */
function parseDailyNoteSettings(value: unknown): DailyNoteSettings {
  const stored =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  const text = (key: keyof DailyNoteSettings) =>
    typeof stored[key] === "string"
      ? stored[key]
      : DEFAULT_DAILY_NOTE_SETTINGS[key];
  const format = text("format");
  return {
    folder: text("folder"),
    format: format.trim() === "" ? DEFAULT_DAILY_NOTE_SETTINGS.format : format,
    template: text("template"),
  };
}
