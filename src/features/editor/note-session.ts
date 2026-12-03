import {
  Autosave,
  contentHash,
  type NotePath,
  type SaveState,
  type Vault,
} from "@carbon-lattice/core";
import { errorText } from "../i18n/error-text";
import { isWithin } from "../../lib/paths";

export type NoteDocument =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      /** The text as it was last read from disk. */
      text: string;
      /**
       * Grows every time `text` is read again: the editor then shows `text`
       * in place of what it holds, even if the two reads gave equal text.
       */
      revision: number;
      /** Where the edits stand compared to the note on disk. */
      save: SaveState;
      /**
       * While `save` is a conflict: whether the note on disk was deleted
       * rather than changed. `null` until that is known.
       */
      deletedOnDisk: boolean | null;
    };

type Ready = Extract<NoteDocument, { status: "ready" }>;

/** What a session needs of the workspace that shows the note. */
export interface SessionHost {
  /** The note is gone from disk: it leaves the tabs and their history. */
  close(): void;
  /** Registers how to write the unsaved edits; returns how to take it back. */
  onFlush(flush: () => Promise<void>): () => void;
}

/**
 * The text of notes this app just renamed, by their new path. The session
 * of the new path starts from it, ready at once, so the note does not
 * blink empty while it would be read again.
 */
const handedOver = new Map<NotePath, string>();

/**
 * Tells the editor that will open the note at `path` its text, which is
 * the text on disk: the note was just renamed, its edits all written.
 */
export function handOver(path: NotePath, text: string): void {
  handedOver.set(path, text);
}

/** The open sessions of each vault, by the path of their note. */
const sessions = new WeakMap<Vault, Map<NotePath, NoteSession>>();

/**
 * The session of the note at `path`, made if there is none. It reads the
 * note once something uses it (`use`).
 */
export function sessionFor(vault: Vault, path: NotePath): NoteSession {
  let open = sessions.get(vault);
  if (open === undefined) {
    open = new Map();
    sessions.set(vault, open);
  }
  let session = open.get(path);
  if (session === undefined) {
    session = new NoteSession(vault, path, () => {
      if (open.get(path) === session) open.delete(path);
    });
    open.set(path, session);
  }
  return session;
}

/**
 * One open note, shared by every editor that shows it, in any pane: it
 * reads the note, saves the edits on their own, and keeps up with changes
 * other programs make to it (ARCHITECTURE.md, section 9):
 *
 * - no unsaved edits: the note is read again and shown;
 * - unsaved edits: nothing is overwritten on either side, and `save`
 *   becomes a conflict for the user to resolve.
 *
 * An edit in one editor is passed at once to the others (`connect`), so
 * they always hold the same text, and there is one autosave: they never
 * save over each other. The edits are also saved when the window loses
 * focus and when the last editor of the note is closed.
 */
export class NoteSession {
  private state: NoteDocument;
  /** The text the editors hold now, edits not saved yet included. */
  private current: string | null;
  private saver: Autosave | null = null;
  /** Ends what `start` set going. */
  private stop: (() => void) | null = null;
  /** Grows with each start, so an answer for an older one is dropped. */
  private generation = 0;
  private readonly listeners = new Set<() => void>();
  /** The editors of the note, in the order they came, and how to reach them. */
  private readonly editors = new Map<symbol, (text: string) => void>();
  /** The users of the session, the earliest first: see `lead`. */
  private readonly users: symbol[] = [];
  private host: SessionHost | null = null;

  constructor(
    private readonly vault: Vault,
    readonly path: NotePath,
    /** Takes the session off the list of open ones. */
    private readonly forget: () => void,
  ) {
    const known = handedOver.get(path);
    this.current = known ?? null;
    this.state =
      known === undefined
        ? { status: "loading" }
        : {
            status: "ready",
            text: known,
            revision: 0,
            save: { status: "saved" },
            deletedOnDisk: null,
          };
  }

  /** The document as the editors show it. */
  readonly getState = (): NoteDocument => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The text the editors hold now: a new editor starts from it. */
  get text(): string {
    return this.current ?? "";
  }

  /**
   * The user that answers questions about the note, such as a conflict,
   * so the question is asked once: the earliest one still there.
   */
  readonly lead = (): symbol | null => this.users[0] ?? null;

  /**
   * Starts using the session: the first user reads the note. Returns a
   * function that stops; when the last user stops, the edits are saved
   * and the session ends.
   */
  use(user: symbol, host: SessionHost): () => void {
    this.host = host;
    this.users.push(user);
    if (this.users.length === 1) {
      if (this.stop === null) this.start();
      this.changed();
    }
    return () => {
      const at = this.users.indexOf(user);
      if (at !== -1) this.users.splice(at, 1);
      this.editors.delete(user);
      if (at === 0) this.changed();
      if (this.users.length > 0) return;
      // React mounts an editor twice in development, and a note moved to
      // another pane mounts its new editor after the old one goes: a moment
      // later, if no one took the session up again, it ends.
      setTimeout(() => {
        if (this.users.length === 0) this.end();
      });
    };
  }

  /**
   * Connects an editor: `apply` receives the whole text after each edit
   * made in another editor of the note. Returns how to disconnect.
   */
  connect(user: symbol, apply: (text: string) => void): () => void {
    this.editors.set(user, apply);
    return () => {
      if (this.editors.get(user) === apply) this.editors.delete(user);
    };
  }

  /** The editor of `user` was edited: `text` is its whole text. */
  edited(user: symbol, text: string): void {
    if (this.saver === null || text === this.current) return;
    this.current = text;
    this.saver.edit(text);
    for (const [other, apply] of this.editors) {
      if (other !== user) apply(text);
    }
  }

  /** Saves now, without waiting for a pause. Also retries a failed save. */
  saveNow(): void {
    void this.saver?.flush();
  }

  /**
   * Puts `text` in every editor of the note and saves it: an earlier
   * version put back. The edits before it are saved first, so the history
   * keeps them, and the text is a version of its own there. Resolves once
   * saved; rejects if it could not be, as on a conflict.
   */
  async restore(text: string): Promise<void> {
    const saver = this.saver;
    if (saver === null) throw new Error("The note is not open");
    await saver.flush();
    if (saver.state.status !== "saved") throw new Error(saveProblem(saver));
    this.vault.history.seal(this.path, "restore");
    this.current = text;
    saver.edit(text);
    for (const apply of this.editors.values()) apply(text);
    await saver.flush();
    if (saver.state.status !== "saved") throw new Error(saveProblem(saver));
  }

  /** Resolves a conflict: the text in the editors replaces the disk version. */
  keepMine(): void {
    const saver = this.saver;
    if (saver === null) return;
    void this.readDisk().then((disk) =>
      saver.keepMine(disk === null ? null : contentHash(disk)),
    );
  }

  /**
   * Resolves a conflict: the editors show the disk version and the unsaved
   * edits are dropped. If the note was deleted on disk, it is closed.
   */
  useDisk(): void {
    const generation = this.generation;
    void this.readDisk().then((disk) => {
      if (this.generation !== generation || this.saver === null) return;
      // Deleted on disk: the disk version of the note is "no note".
      if (disk === null) this.host?.close();
      else this.showDisk(disk);
    });
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }

  private setState(state: NoteDocument): void {
    this.state = state;
    this.changed();
  }

  private update(change: (ready: Ready) => Ready): void {
    if (this.state.status === "ready") this.setState(change(this.state));
  }

  private readDisk(): Promise<string | null> {
    return this.vault.notes.read(this.path).then(
      (text) => text,
      () => null,
    );
  }

  /** Shows `disk`, just read from disk, in place of the editors' text. */
  private showDisk(disk: string): void {
    this.saver?.useDisk(contentHash(disk));
    this.current = disk;
    this.update((ready) => ({
      ...ready,
      text: disk,
      revision: ready.revision + 1,
    }));
  }

  private start(): void {
    const generation = ++this.generation;
    const stale = () => this.generation !== generation;
    const { vault, path } = this;

    const begin = (text: string) => {
      const saver = new Autosave({
        notes: vault.notes,
        path,
        baseHash: contentHash(text),
        onState: (save) => {
          if (stale()) return;
          this.update((ready) => ({ ...ready, save, deletedOnDisk: null }));
          if (save.status !== "conflict") return;
          // For the wording of the question: changed, or deleted?
          void this.readDisk().then((disk) => {
            if (stale() || saver.state.status !== "conflict") return;
            this.update((ready) => ({
              ...ready,
              deletedOnDisk: disk === null,
            }));
          });
        },
      });
      this.saver = saver;
      this.current = text;
      const revision = this.state.status === "ready" ? this.state.revision : 0;
      this.setState({
        status: "ready",
        text,
        revision,
        save: saver.state,
        deletedOnDisk: null,
      });
    };

    const known = handedOver.get(path);
    handedOver.delete(path);
    if (known !== undefined) begin(known);
    else
      vault.notes.read(path).then(
        (text) => {
          if (!stale()) begin(text);
        },
        (reason: unknown) => {
          if (!stale()) {
            this.setState({ status: "error", message: errorText(reason) });
          }
        },
      );

    /** Another program changed or deleted this note. */
    const onOutsideChange = async (removed: boolean) => {
      const saver = this.saver;
      if (saver === null) {
        // Still being read for the first time: there is nothing to rescue.
        if (removed) this.host?.close();
        return;
      }
      if (saver.state.status !== "saved") {
        // There are unsaved edits. Writing them now finds out what this is:
        // a conflict, or the very same text arriving from elsewhere.
        void saver.flush();
        return;
      }
      if (removed) {
        this.host?.close();
        return;
      }
      const disk = await this.readDisk();
      if (stale() || disk === null) return;
      // Typed while the note was being read: now it is the case above.
      if (saver.state.status !== "saved") void saver.flush();
      else this.showDisk(disk);
    };

    const stopChanged = vault.on("changed", (change) => {
      if (change.kind === "removed") {
        // Deleting a folder deletes the notes inside it.
        if (isWithin(path, change.path)) void onOutsideChange(true);
      } else if (change.path === path) void onOutsideChange(false);
    });
    // The vault itself rewrote the note: its links or its tags. For the
    // editors it is as if another program did.
    const stopRewritten = vault.on("rewritten", (change) => {
      if (change.path === path) void onOutsideChange(false);
    });

    const flush = () => this.saver?.flush() ?? Promise.resolve();
    const stopFlushing = this.host?.onFlush(flush) ?? (() => {});
    const onBlur = () => void flush();
    window.addEventListener("blur", onBlur);
    // The window is closing: start the write, it may still get through.
    window.addEventListener("pagehide", onBlur);

    this.stop = () => {
      stopChanged();
      stopRewritten();
      stopFlushing();
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", onBlur);
    };
  }

  /** The last user is gone: the edits are saved and the session forgotten. */
  private end(): void {
    this.generation++;
    this.stop?.();
    this.stop = null;
    const saver = this.saver;
    this.saver = null;
    void saver?.close();
    this.forget();
  }
}

/** Why the edits of a note are not saved, for an error. */
function saveProblem(saver: Autosave): string {
  const state = saver.state;
  return state.status === "failed"
    ? state.message
    : `The note is not saved: ${state.status}`;
}
