import type { SqlDatabase } from "../platform";
import type { NotePath } from "../types";
import { contentHash } from "../util/hash";
import { lineChanges } from "../util/line-diff";
import { HistoryStore, type VersionRow } from "./history-store";

/** What made a version of a note. */
export type VersionSource =
  /** The note as it was found, before this app first saved it. */
  | "original"
  /** Edits made in this app: a stretch of them, `intervalMs` long at most. */
  | "edit"
  /** Another program changed the note: a sync tool, another editor. */
  | "outside"
  /** This app changed it on its own: links to a renamed note, a tag. */
  | "rewrite"
  /** An older version put back. */
  | "restore";

/** A version of a note, as the history lists it. */
export interface NoteVersion {
  id: number;
  path: NotePath;
  /** When the note had this text, milliseconds since the epoch. */
  time: number;
  source: VersionSource;
  /** `contentHash` of the text. */
  hash: string;
  /** Length of the text, in UTF-16 code units. */
  size: number;
  /** Lines added and removed since the version before it, of those kept. */
  added: number;
  removed: number;
  /** A name the user gave it: a named version is never thinned out. */
  label: string | null;
}

/** How the history keeps versions. */
export interface HistoryOptions {
  /**
   * Whether new versions are kept. Off, saves and outside changes leave
   * the history as it is: what it holds stays, and still follows moves.
   */
  enabled: boolean;
  /**
   * How long one version gathers the edits that follow it: a save later
   * than that after its first one starts a new version.
   */
  intervalMs: number;
  /** How many days a version is kept, unless it is named. */
  keepDays: number;
}

export const DEFAULT_HISTORY_OPTIONS: HistoryOptions = {
  enabled: true,
  intervalMs: 5 * 60_000,
  keepDays: 30,
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface NoteHistoryOptions {
  /** Opens the database of the history; called once, when first needed. */
  open: () => Promise<SqlDatabase>;
  /** Reads a note, for a change another program made. */
  read: (path: NotePath) => Promise<string>;
  /** The versions of the note at `path` changed. */
  onChange: (path: NotePath) => void;
  /** Starts empty: what the database held is deleted once it opens. */
  fresh?: boolean;
  now?: () => number;
}

/**
 * The history of the notes of a vault: versions of their text, kept in a
 * database of their own outside the vault (ARCHITECTURE.md, section 4.1).
 *
 * Every save of a note goes through `wrote`. The text before the save is
 * kept if the history did not have it yet, and the text saved either
 * starts a new version or, within `intervalMs` of the first save of the
 * newest one, takes its place: the history holds a version every few
 * minutes of work, and always the last text this app saved. Older
 * versions are thinned out: all of the last day, one an hour for a week,
 * one a day up to `keepDays`.
 *
 * The history never stands in the way of a save: whatever goes wrong
 * with it, the note is still written, and the error is only kept.
 */
export class NoteHistory {
  private options: HistoryOptions = DEFAULT_HISTORY_OPTIONS;
  private store: Promise<HistoryStore> | null = null;
  /** Every change, one after the other. */
  private queue: Promise<void> = Promise.resolve();
  /** Notes whose next save starts a new version, and what makes it. */
  private readonly sealed = new Map<NotePath, VersionSource>();
  private closed = false;
  private readonly now: () => number;
  /** The last thing that went wrong, for the console and tests. */
  lastError: unknown = null;

  constructor(private readonly host: NoteHistoryOptions) {
    this.now = host.now ?? Date.now;
  }

  /** Sets how versions are kept; also thins out what is now kept too long. */
  configure(options: Partial<HistoryOptions>): void {
    const next = { ...this.options, ...options };
    const longer = next.keepDays > this.options.keepDays;
    this.options = next;
    if (!longer) void this.thinAll();
  }

  get settings(): HistoryOptions {
    return this.options;
  }

  /** The versions of a note, the newest first. */
  async list(path: NotePath): Promise<NoteVersion[]> {
    await this.idle();
    const rows = await (await this.open()).list(path);
    return rows.map(toVersion);
  }

  /** The text of a version; rejects if it is gone. */
  async text(id: number): Promise<string> {
    const text = await (await this.open()).text(id);
    if (text === null) throw new Error(`No version ${id} in the history`);
    return text;
  }

  /**
   * Keeps `text`, the note at `path` as it is now, as a version of its own
   * named `label`; names the newest version instead if it has this text.
   */
  save(path: NotePath, text: string, label: string): Promise<void> {
    if (!this.options.enabled) return Promise.resolve();
    return this.run(
      path,
      async (store) => {
        const [latest] = await store.latest(path);
        const hash = contentHash(text);
        if (latest !== null && latest.hash === hash) {
          await store.setLabel(latest.id, label);
        } else {
          await this.insert(store, path, text, "edit", latest, label);
        }
        this.sealed.set(path, "edit");
      },
      true,
    );
  }

  /** Names a version, so it is kept; `null` takes the name away. */
  rename(id: number, label: string | null): Promise<void> {
    return this.runOn(id, (store) => store.setLabel(id, label));
  }

  /** Deletes a version. */
  remove(id: number): Promise<void> {
    return this.runOn(id, async (store, row) => {
      await this.drop(store, await store.list(row.path), new Set([id]));
    });
  }

  /**
   * The next save of the note starts a version of its own, made by
   * `source`: for a version put back, so it does not take the place of
   * the edits before it.
   */
  seal(path: NotePath, source: VersionSource = "edit"): void {
    this.sealed.set(path, source);
  }

  /**
   * This app saved `after` over `before` (`null`: there was no note). Not
   * waited for by the save.
   */
  wrote(
    path: NotePath,
    before: string | null,
    after: string,
    source: VersionSource,
  ): void {
    if (!isNote(path) || !this.options.enabled) return;
    void this.run(path, async (store) => {
      let [latest, previous] = await store.latest(path);
      // What was on disk is not in the history yet: the note before this
      // app first saved it, or after another program changed it unseen.
      if (before !== null && latest?.hash !== contentHash(before)) {
        await this.insert(
          store,
          path,
          before,
          latest === null ? "original" : "outside",
          latest,
        );
        [latest, previous] = await store.latest(path);
      }
      const hash = contentHash(after);
      if (latest?.hash === hash) return;
      const sealed = this.sealed.get(path);
      this.sealed.delete(path);
      const now = this.now();
      if (
        sealed === undefined &&
        source === "edit" &&
        latest !== null &&
        latest.source === "edit" &&
        latest.label === null &&
        now - latest.opened < this.options.intervalMs
      ) {
        const base =
          previous === null ? "" : ((await store.text(previous.id)) ?? "");
        await store.replace(
          latest.id,
          { time: now, hash, size: after.length, ...lineChanges(base, after) },
          after,
        );
        return;
      }
      await this.insert(store, path, after, sealed ?? source, latest);
    });
  }

  /** Another program changed a note: kept if the note has a history. */
  changedOutside(path: NotePath): void {
    if (!isNote(path) || !this.options.enabled) return;
    void this.run(path, async (store) => {
      if (!(await store.has(path))) return;
      const text = await this.host.read(path);
      const [latest] = await store.latest(path);
      if (latest?.hash === contentHash(text)) return;
      await this.insert(store, path, text, "outside", latest);
      this.sealed.delete(path);
    });
  }

  /** A note, or a folder of notes, was moved: the history goes with it. */
  moved(from: NotePath, to: NotePath): void {
    void this.run(to, async (store) => {
      await store.move(from, to);
      for (const [path, source] of [...this.sealed]) {
        if (path === from || path.startsWith(`${from}/`)) {
          this.sealed.delete(path);
          this.sealed.set(to + path.slice(from.length), source);
        }
      }
    });
  }

  /** Resolves once every change asked for so far is done. */
  async idle(): Promise<void> {
    let seen: Promise<void>;
    do {
      seen = this.queue;
      await seen;
    } while (seen !== this.queue);
  }

  /** Thins out the history of every note, as `configure` does. */
  thinAll(): Promise<void> {
    const cutoff = this.now() - DAY;
    return this.run(null, async (store) => {
      for (const path of await store.pathsBefore(cutoff)) {
        await this.thin(store, path);
      }
    });
  }

  async close(): Promise<void> {
    this.closed = true;
    await this.idle();
    const store = this.store;
    this.store = null;
    if (store !== null) await (await store).close();
  }

  private open(): Promise<HistoryStore> {
    if (this.closed) return Promise.reject(new Error("The vault is closed"));
    this.store ??= this.host.open().then(async (db) => {
      try {
        const store = await HistoryStore.open(db);
        if (this.host.fresh === true) await store.clear();
        return store;
      } catch (error) {
        await db.close().catch(() => {});
        throw error;
      }
    });
    return this.store;
  }

  /**
   * Runs `change` after the ones before it; `path` is the note it changes,
   * told to `onChange` after. A failure is kept, not thrown on.
   */
  private run(
    path: NotePath | null,
    change: (store: HistoryStore) => Promise<void>,
    /** Rejects with the failure too: for what the user asked for. */
    rethrow = false,
  ): Promise<void> {
    const done = this.queue.then(async () => {
      if (this.closed) return;
      try {
        await change(await this.open());
        if (path !== null) this.host.onChange(path);
      } catch (error) {
        this.lastError = error;
        if (rethrow) throw error;
      }
    });
    this.queue = done.catch(() => {});
    return done;
  }

  /** As `run`, for a change to the version `id`; rejects if it is gone. */
  private async runOn(
    id: number,
    change: (store: HistoryStore, row: VersionRow) => Promise<void>,
  ): Promise<void> {
    const store = await this.open();
    const row = await store.get(id);
    if (row === null) throw new Error(`No version ${id} in the history`);
    await this.run(row.path, (s) => change(s, row), true);
  }

  private async insert(
    store: HistoryStore,
    path: NotePath,
    text: string,
    source: VersionSource,
    latest: VersionRow | null,
    label: string | null = null,
  ): Promise<void> {
    const base =
      latest === null ? null : ((await store.text(latest.id)) ?? null);
    const changes =
      base === null ? { added: 0, removed: 0 } : lineChanges(base, text);
    const now = this.now();
    await store.insert(
      {
        path,
        time: now,
        opened: now,
        source,
        hash: contentHash(text),
        size: text.length,
        label,
        ...changes,
      },
      text,
    );
    await this.thin(store, path);
  }

  /**
   * Drops the versions of a note the history keeps no longer: past
   * `keepDays`, and all but the newest of each hour after a day and of
   * each day after a week. Named versions and the newest one stay.
   */
  private async thin(store: HistoryStore, path: NotePath): Promise<void> {
    const rows = await store.list(path);
    const drop = versionsToDrop(rows, this.now(), this.options.keepDays);
    await this.drop(store, rows, drop);
  }

  /**
   * Deletes the versions `drop` of `rows`, the versions of one note the
   * newest first, and counts the changes of a version again where the one
   * before it went.
   */
  private async drop(
    store: HistoryStore,
    rows: readonly VersionRow[],
    drop: ReadonlySet<number>,
  ): Promise<void> {
    if (drop.size === 0) return;
    await store.remove([...drop]);
    const kept = rows.filter((row) => !drop.has(row.id));
    for (let i = 0; i < kept.length; i++) {
      const row = kept[i];
      const before = kept[i + 1] ?? null;
      const at = rows.indexOf(row);
      if ((rows[at + 1] ?? null) === before) continue;
      const text = (await store.text(row.id)) ?? "";
      const changes =
        before === null
          ? { added: 0, removed: 0 }
          : lineChanges((await store.text(before.id)) ?? "", text);
      await store.setChanges(row.id, changes.added, changes.removed);
    }
  }
}

/** The ids of `rows`, the newest first, that thinning drops at `now`. */
export function versionsToDrop(
  rows: readonly Pick<VersionRow, "id" | "time" | "label">[],
  now: number,
  keepDays: number,
): Set<number> {
  const drop = new Set<number>();
  const buckets = new Set<string>();
  rows.forEach((row, index) => {
    if (index === 0 || row.label !== null) return;
    const age = now - row.time;
    if (age >= keepDays * DAY) {
      drop.add(row.id);
      return;
    }
    if (age < DAY) return;
    const bucket =
      age < 7 * DAY
        ? `h${Math.floor(row.time / HOUR)}`
        : `d${Math.floor(row.time / DAY)}`;
    // The rows come newest first: the first of a bucket stays.
    if (buckets.has(bucket)) drop.add(row.id);
    else buckets.add(bucket);
  });
  return drop;
}

/** Only notes have a history, not the other files of the vault. */
function isNote(path: NotePath): boolean {
  return path.toLowerCase().endsWith(".md");
}

function toVersion(row: VersionRow): NoteVersion {
  return {
    id: row.id,
    path: row.path,
    time: row.time,
    source: row.source,
    hash: row.hash,
    size: row.size,
    added: row.added,
    removed: row.removed,
    label: row.label,
  };
}
