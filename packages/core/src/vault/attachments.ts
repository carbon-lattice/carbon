import type { NotePath } from "../types";
import { CONFIG_FILE, readVaultConfig, writeVaultConfig } from "./config";
import { makeFolders, type VaultContext } from "./entries";
import { parentOf, resolveInVault, resolveNewInVault } from "./path";

/**
 * The folder offered for attachments, from the vault root or beside the
 * note, when one is chosen.
 */
export const ATTACHMENTS_FOLDER = "attachments";

/**
 * Where new attachments go, a setting of the vault: its root; a folder
 * of it (`folder`, from the root: "/" or "" is the root itself); the
 * folder of the note they are added to; or a subfolder of that
 * (`folder`, from the folder of the note).
 */
export type AttachmentLocation =
  | { kind: "root" }
  | { kind: "folder"; folder: string }
  | { kind: "noteFolder" }
  | { kind: "noteSubfolder"; folder: string };

/** Where attachments go until it is set: the vault root. */
export const DEFAULT_ATTACHMENT_LOCATION: AttachmentLocation = {
  kind: "root",
};

/** The key of the location in `.carbon/config.json`. */
const CONFIG_KEY = "attachments";

/**
 * Files that notes show but that are not notes: images, for a start. Paths
 * are relative to the vault root.
 */
export class Attachments {
  constructor(private readonly context: VaultContext) {}

  /** Reads a file of the vault as bytes. */
  async read(path: string): Promise<Uint8Array> {
    const { root, fs } = this.context;
    return fs.readBytes(resolveInVault(root, path));
  }

  /**
   * Where new attachments go, as `.carbon/config.json` says: read each
   * time, so a change made by hand or on another device counts at once.
   */
  async location(): Promise<AttachmentLocation> {
    const config = await readVaultConfig(this.context.root, this.context.fs);
    return parseLocation(config[CONFIG_KEY]) ?? DEFAULT_ATTACHMENT_LOCATION;
  }

  /** Sets where new attachments go, in `.carbon/config.json`. */
  async setLocation(location: AttachmentLocation): Promise<void> {
    const { root, fs, own } = this.context;
    await writeVaultConfig(root, fs, CONFIG_KEY, location);
    await own.wrote(`${root}/${CONFIG_FILE}`);
  }

  /**
   * Saves a new attachment where the setting of the vault says, for the
   * note it is added to (`note`), and resolves with its path. Nothing is
   * ever overwritten: if the name is taken, a number is added to it
   * ("photo.png", then "photo-1.png").
   */
  async save(
    fileName: string,
    bytes: Uint8Array,
    note?: NotePath,
  ): Promise<string> {
    return this.add(fileName, note, (target) =>
      this.context.fs.writeBytesAtomic(target, bytes),
    );
  }

  /**
   * Copies a file from outside the vault to where `save` puts one, under
   * its own name, and resolves with its path in the vault. `source` is an
   * absolute path on the device, `/` separated. The file itself stays
   * where it is.
   */
  async import(source: string, note?: NotePath): Promise<string> {
    return this.add(source, note, (target) =>
      this.context.fs.importFile(source, target),
    );
  }

  /** Finds a free name in the folder for attachments and puts a file there. */
  private async add(
    fileName: string,
    note: NotePath | undefined,
    put: (target: string) => Promise<void>,
  ): Promise<string> {
    const { root, fs, own } = this.context;
    const name = safeName(fileName);
    const dot = name.lastIndexOf(".");
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const ending = dot > 0 ? name.slice(dot) : "";

    const folder = attachmentFolder(await this.location(), note);
    if (folder !== "") await makeFolders(this.context, `${root}/${folder}`);
    for (let n = 0; ; n++) {
      const file = `${stem}${n === 0 ? "" : `-${n}`}${ending}`;
      const path = folder === "" ? file : `${folder}/${file}`;
      const target = resolveNewInVault(root, path);
      if (await fs.exists(target)) continue;
      await put(target);
      await own.wrote(target);
      return path;
    }
  }

  /**
   * Finds the file a note points at with `target`, the address written in
   * `![alt](target)`. The address is tried relative to the folder of the
   * note, as Markdown means it, then relative to the vault root. Resolves
   * with `null` if it is not a file of this vault: a web address, a path
   * that leaves the vault, or nothing there.
   */
  async find(note: NotePath, target: string): Promise<string | null> {
    const { root, fs } = this.context;
    const address = decodeTarget(target);
    if (address === null) return null;
    const candidates = [
      normalize(`${parentOf(note)}/${address}`),
      normalize(address),
    ];
    for (const path of candidates) {
      if (path === null) continue;
      const stat = await fs.stat(resolveInVault(root, path)).catch(() => null);
      if (stat?.kind === "file") return path;
    }
    return null;
  }
}

/**
 * The folder, relative to the vault root ("" for the root), where a new
 * attachment of the note `note` goes by `location`. Without a note, those
 * that go beside the note go to the root. A folder that would climb out
 * of the vault is the root, or the folder of the note.
 */
export function attachmentFolder(
  location: AttachmentLocation,
  note?: NotePath,
): string {
  const noteFolder =
    note === undefined || !note.includes("/") ? "" : parentOf(note);
  switch (location.kind) {
    case "root":
      return "";
    case "folder":
      return normalize(location.folder) ?? "";
    case "noteFolder":
      return noteFolder;
    case "noteSubfolder":
      return normalize(`${noteFolder}/${location.folder}`) ?? noteFolder;
  }
}

/** A location as stored, or `null` if it is not one. */
function parseLocation(value: unknown): AttachmentLocation | null {
  if (typeof value !== "object" || value === null) return null;
  const { kind, folder } = value as { kind?: unknown; folder?: unknown };
  if (kind === "root" || kind === "noteFolder") return { kind };
  if (
    (kind === "folder" || kind === "noteSubfolder") &&
    typeof folder === "string"
  ) {
    return { kind, folder };
  }
  return null;
}

/**
 * The address to write in a note at `note` so that it points at the vault
 * file `path`: relative to the folder of the note, and escaped so it can
 * stand inside `![alt](...)` whatever characters the name has.
 */
export function attachmentLink(note: NotePath, path: string): string {
  const from = note.split("/").slice(0, -1);
  const to = path.split("/");
  let common = 0;
  while (
    common < from.length &&
    common < to.length - 1 &&
    from[common] === to[common]
  ) {
    common++;
  }
  const up = from.slice(common).map(() => "..");
  return [...up, ...to.slice(common)].map(escapeSegment).join("/");
}

/** Percent-escapes what would end or confuse a Markdown link address. */
function escapeSegment(segment: string): string {
  return segment === ".."
    ? segment
    : encodeURIComponent(segment).replace(
        /[()]/g,
        (c) => `%${c.charCodeAt(0).toString(16)}`,
      );
}

/** The path a link address stands for, or `null` if it is not a local path. */
function decodeTarget(target: string): string | null {
  let address = target.trim();
  // An address with spaces is written as `<my file.png>`.
  if (address.startsWith("<") && address.endsWith(">")) {
    address = address.slice(1, -1);
  }
  // "https:", "data:", "//host" and "#heading" are not files of the vault.
  if (address === "" || /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(address)) {
    return null;
  }
  try {
    return decodeURIComponent(address);
  } catch {
    // A stray "%" that is not an escape: take the address as written.
    return address;
  }
}

/** Resolves "." and ".."; `null` if the path climbs out of the vault. */
function normalize(path: string): string | null {
  const segments: string[] = [];
  for (const segment of path.replaceAll("\\", "/").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (segments.length === 0) return null;
      segments.pop();
    } else segments.push(segment);
  }
  return segments.length === 0 ? null : segments.join("/");
}

/** A file name that is one visible path segment on every system. */
function safeName(fileName: string): string {
  // A name that comes with a path keeps only its last part.
  const last = fileName.split(/[\\/]/).pop() ?? "";
  const name = last
    .replace(/[:*?"<>|]/g, "-")
    .replace(/^\.+/, "")
    .trim();
  return name === "" ? "attachment" : name;
}
