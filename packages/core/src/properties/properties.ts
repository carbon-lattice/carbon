import type { IndexStore } from "../index/index-store";
import { editFrontmatter } from "../parser/frontmatter-edit";
import { contentHash } from "../util/hash";
import type { NotePath, PropertyCount, PropertyNote } from "../types";
import { VaultError } from "../errors";

/** What `Properties` needs from the vault. */
export interface PropertiesContext {
  /** The index once it is open; rejects if there is none. */
  index(): Promise<IndexStore>;
  /** The index once it also holds every change so far. */
  caughtUp(): Promise<IndexStore>;
  /** `Notes.read`. */
  read(path: NotePath): Promise<string>;
  /** `Notes.write`: rejects if the note is not `baseHash` any more. */
  write(path: NotePath, text: string, baseHash: string): Promise<unknown>;
}

/** What renaming a property did to the notes of the vault. */
export interface PropertyRename {
  /** Notes whose property was renamed. */
  updated: NotePath[];
  /**
   * Notes that have the property but were not written: they have the new
   * name already, changed since they were read, or could not be read or
   * written.
   */
  failed: NotePath[];
}

/**
 * The properties of the vault: the keys of the frontmatter of its notes,
 * but `tags` and `aliases`, which are told apart (ARCHITECTURE.md, section
 * 4.2). Answered from the index; during the startup scan the answers may
 * miss notes it has not reached yet.
 */
export class Properties {
  constructor(private readonly context: PropertiesContext) {}

  /** Every property with its count of notes (`IndexStore.properties`). */
  async all(): Promise<PropertyCount[]> {
    return (await this.context.index()).properties();
  }

  /** The notes with the property `key`, by path, with their values. */
  async notes(key: string): Promise<PropertyNote[]> {
    return (await this.context.index()).notesWithProperty(key);
  }

  /**
   * Renames the property `from` to `to` in every note that has it, in its
   * frontmatter (`editFrontmatter`), which keeps the value, the comments
   * and the order of keys. Each note is written only if it did not change
   * since it was read; a note that has `to` already is left as it is, and
   * counts as failed. Resolves once the index has every note written.
   * Rejects if `to` is empty, or is `tags` or `aliases`.
   */
  async rename(from: string, to: string): Promise<PropertyRename> {
    const name = to.trim();
    if (name === "" || name === "tags" || name === "aliases") {
      throw new VaultError("notAProperty", to, `Not a property: ${to}`);
    }
    const result: PropertyRename = { updated: [], failed: [] };
    if (from === name) return result;

    const index = await this.context.caughtUp();
    for (const { path } of await index.notesWithProperty(from)) {
      try {
        const text = await this.context.read(path);
        const change = editFrontmatter(text, {
          kind: "rename",
          from,
          to: name,
        });
        if (change === null) {
          result.failed.push(path);
          continue;
        }
        const renamed =
          text.slice(0, change.from) + change.insert + text.slice(change.to);
        await this.context.write(path, renamed, contentHash(text));
        result.updated.push(path);
      } catch {
        result.failed.push(path);
      }
    }
    await this.context.caughtUp();
    return result;
  }
}
