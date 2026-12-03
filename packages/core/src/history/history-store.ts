import type { SqlDatabase } from "../platform";
import type { NotePath } from "../types";
import type { VersionSource } from "./note-history";

/**
 * Bump on every change to `SCHEMA`. The history is not a cache: a
 * database of another version is left alone, and the history is off
 * (`open` rejects), never thrown away.
 */
export const HISTORY_SCHEMA_VERSION = 1;

/**
 * One row per version of a note: its whole text, when it was saved, when
 * the stretch of edits it gathers began (`opened`), what made it, and
 * how many lines it adds and removes to the version before it.
 */
const SCHEMA = [
  `CREATE TABLE versions (
     id INTEGER PRIMARY KEY,
     path TEXT NOT NULL,
     time INTEGER NOT NULL,
     opened INTEGER NOT NULL,
     source TEXT NOT NULL,
     hash TEXT NOT NULL,
     size INTEGER NOT NULL,
     added INTEGER NOT NULL,
     removed INTEGER NOT NULL,
     label TEXT,
     text TEXT NOT NULL
   )`,
  "CREATE INDEX versions_by_path ON versions (path, time, id)",
];

/** A version as the store keeps it, without its text. */
export interface VersionRow {
  id: number;
  path: NotePath;
  time: number;
  opened: number;
  source: VersionSource;
  hash: string;
  size: number;
  added: number;
  removed: number;
  label: string | null;
}

/** What a new version is made of. */
export type NewVersion = Omit<VersionRow, "id">;

const COLUMNS =
  "id, path, time, opened, source, hash, size, added, removed, label";

/** The SQL of the history; `NoteHistory` decides what goes in. */
export class HistoryStore {
  private constructor(private readonly db: SqlDatabase) {}

  /** Uses an open database, made ready if new. Rejects on another version. */
  static async open(db: SqlDatabase): Promise<HistoryStore> {
    const [{ user_version }] = await db.select<{ user_version: number }>(
      "PRAGMA user_version",
    );
    if (user_version === HISTORY_SCHEMA_VERSION) return new HistoryStore(db);
    if (user_version !== 0) {
      throw new Error(
        `The note history has version ${user_version}, this app reads ${HISTORY_SCHEMA_VERSION}`,
      );
    }
    await db.select("PRAGMA journal_mode = WAL");
    await db.batch([
      ...SCHEMA.map((sql) => ({ sql, params: [] })),
      { sql: `PRAGMA user_version = ${HISTORY_SCHEMA_VERSION}`, params: [] },
    ]);
    return new HistoryStore(db);
  }

  /** The versions of a note, the newest first. */
  list(path: NotePath): Promise<VersionRow[]> {
    return this.db.select<VersionRow>(
      `SELECT ${COLUMNS} FROM versions WHERE path = ?
       ORDER BY time DESC, id DESC`,
      [path],
    );
  }

  /** The newest version of a note, and the one before it. */
  async latest(
    path: NotePath,
  ): Promise<[VersionRow | null, VersionRow | null]> {
    const rows = await this.db.select<VersionRow>(
      `SELECT ${COLUMNS} FROM versions WHERE path = ?
       ORDER BY time DESC, id DESC LIMIT 2`,
      [path],
    );
    return [rows[0] ?? null, rows[1] ?? null];
  }

  async get(id: number): Promise<VersionRow | null> {
    const rows = await this.db.select<VersionRow>(
      `SELECT ${COLUMNS} FROM versions WHERE id = ?`,
      [id],
    );
    return rows[0] ?? null;
  }

  /** The text of a version; `null` if there is no such version. */
  async text(id: number): Promise<string | null> {
    const rows = await this.db.select<{ text: string }>(
      "SELECT text FROM versions WHERE id = ?",
      [id],
    );
    return rows[0]?.text ?? null;
  }

  async insert(version: NewVersion, text: string): Promise<void> {
    await this.db.execute(
      `INSERT INTO versions
         (path, time, opened, source, hash, size, added, removed, label, text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        version.path,
        version.time,
        version.opened,
        version.source,
        version.hash,
        version.size,
        version.added,
        version.removed,
        version.label,
        text,
      ],
    );
  }

  /** Puts newer text in a version: the edits it gathers went on. */
  async replace(
    id: number,
    change: Pick<VersionRow, "time" | "hash" | "size" | "added" | "removed">,
    text: string,
  ): Promise<void> {
    await this.db.execute(
      `UPDATE versions SET time = ?, hash = ?, size = ?, added = ?,
         removed = ?, text = ?
       WHERE id = ?`,
      [
        change.time,
        change.hash,
        change.size,
        change.added,
        change.removed,
        text,
        id,
      ],
    );
  }

  /** Sets how many lines a version adds and removes to the one before. */
  async setChanges(id: number, added: number, removed: number): Promise<void> {
    await this.db.execute(
      "UPDATE versions SET added = ?, removed = ? WHERE id = ?",
      [added, removed, id],
    );
  }

  async setLabel(id: number, label: string | null): Promise<void> {
    await this.db.execute("UPDATE versions SET label = ? WHERE id = ?", [
      label,
      id,
    ]);
  }

  async remove(ids: readonly number[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.batch(
      ids.map((id) => ({
        sql: "DELETE FROM versions WHERE id = ?",
        params: [id],
      })),
    );
  }

  /**
   * The note at `from`, or every note inside the folder `from`, moved to
   * `to`: its versions go with it.
   */
  async move(from: NotePath, to: NotePath): Promise<void> {
    await this.db.batch([
      {
        sql: "UPDATE versions SET path = ? WHERE path = ?",
        params: [to, from],
      },
      {
        sql: `UPDATE versions SET path = ? || substr(path, ?)
              WHERE substr(path, 1, ?) = ?`,
        params: [`${to}/`, from.length + 2, from.length + 1, `${from}/`],
      },
    ]);
  }

  /** Whether a note has any version. */
  async has(path: NotePath): Promise<boolean> {
    const rows = await this.db.select<{ found: number }>(
      "SELECT 1 AS found FROM versions WHERE path = ? LIMIT 1",
      [path],
    );
    return rows.length > 0;
  }

  /** The notes with a version saved before `time`: to thin out. */
  async pathsBefore(time: number): Promise<NotePath[]> {
    const rows = await this.db.select<{ path: string }>(
      "SELECT DISTINCT path FROM versions WHERE time < ?",
      [time],
    );
    return rows.map((row) => row.path);
  }

  /** Deletes every version. */
  async clear(): Promise<void> {
    await this.db.execute("DELETE FROM versions");
  }

  close(): Promise<void> {
    return this.db.close();
  }
}
