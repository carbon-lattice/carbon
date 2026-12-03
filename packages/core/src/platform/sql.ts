/** A value SQLite stores and returns: the index needs no others. */
export type SqlValue = string | number | null;

/** One statement of a `batch`: `?` takes `params` in order. */
export interface SqlStatement {
  sql: string;
  params: readonly SqlValue[];
}

/**
 * An SQLite database. Every `execute` is its own transaction: the Tauri
 * `sql` plugin has no transaction API and spreads calls over a connection
 * pool (ARCHITECTURE.md, section 7). `batch` runs several in one.
 */
export interface SqlDatabase {
  /** Runs one statement that returns no rows. `?` takes `params` in order. */
  execute(sql: string, params?: readonly SqlValue[]): Promise<void>;
  /**
   * Runs statements that return no rows, in order, in one transaction: all
   * of them or, if one fails, none. One commit, so one wait for the disk,
   * instead of one per statement (ADR-029).
   */
  batch(statements: readonly SqlStatement[]): Promise<void>;
  /** Runs one query and returns its rows as objects keyed by column. */
  select<Row>(sql: string, params?: readonly SqlValue[]): Promise<Row[]>;
  close(): Promise<void>;
}

/**
 * Where a database file goes: the app cache directory, for what can be
 * built again (the index), or the app data directory, for what cannot
 * (the history of notes). Both are outside every vault, so sync tools
 * never see the databases (ARCHITECTURE.md, section 4.1).
 */
export type SqlPlace = "cache" | "data";

/** Where the core keeps its databases. */
export interface SqlDatabases {
  /**
   * Opens the database file `name` in the directory `place`, by default
   * the cache, and creates it if it does not exist.
   */
  open(name: string, place?: SqlPlace): Promise<SqlDatabase>;
}
