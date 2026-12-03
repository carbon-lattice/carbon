import { describe, expect, test } from "bun:test";
import {
  contentHash,
  lineChanges,
  Vault,
  type NoteVersion,
} from "../src/index";
import { versionsToDrop } from "../src/history/note-history";
import { createMemoryPlatform } from "./fakes";

const ROOT = "/v";
const DELAY = 5;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

async function setup(files: Record<string, string> = {}) {
  const seeded = Object.fromEntries(
    Object.entries(files).map(([path, text]) => [`${ROOT}/${path}`, text]),
  );
  const platform = createMemoryPlatform(seeded);
  await platform.fs.mkdir(ROOT);
  const vault = await Vault.open(ROOT, platform, { changeDelayMs: DELAY });
  const clock = { now: 1_000 * DAY };
  // The tests move the clock of the history by hand.
  (vault.history as unknown as { now: () => number }).now = () => clock.now;
  /** Saves `text` over what the note holds now. */
  const save = async (path: string, text: string) => {
    const before = await vault.notes.read(path).catch(() => null);
    await vault.notes.write(
      path,
      text,
      before === null ? null : contentHash(before),
    );
    await vault.history.idle();
  };
  const versions = async (path: string) => {
    const list = await vault.history.list(path);
    return Promise.all(
      list.map(async (v) => ({ ...v, text: await vault.history.text(v.id) })),
    );
  };
  return { platform, vault, clock, save, versions };
}

const texts = (list: { text: string }[]) => list.map((v) => v.text);
const sources = (list: NoteVersion[]) => list.map((v) => v.source);

describe("lineChanges", () => {
  test("counts added, removed and changed lines", () => {
    expect(lineChanges("a\nb\nc", "a\nb\nc")).toEqual({ added: 0, removed: 0 });
    expect(lineChanges("a\nc", "a\nb\nc")).toEqual({ added: 1, removed: 0 });
    expect(lineChanges("a\nb\nc", "a\nc")).toEqual({ added: 0, removed: 1 });
    expect(lineChanges("a\nb\nc", "a\nB\nc")).toEqual({ added: 1, removed: 1 });
    expect(lineChanges("", "a\nb")).toEqual({ added: 2, removed: 0 });
    expect(lineChanges("x\ny", "")).toEqual({ added: 0, removed: 2 });
  });

  test("finds the shortest edit, not the longest", () => {
    expect(lineChanges("a\nb\nc\nd", "b\nc\nd\na")).toEqual({
      added: 1,
      removed: 1,
    });
  });
});

describe("history of a note", () => {
  test("keeps the note as found, then the saved text", async () => {
    const { save, versions } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    const list = await versions("a.md");
    expect(texts(list)).toEqual(["two", "one"]);
    expect(sources(list)).toEqual(["edit", "original"]);
  });

  test("gathers saves within the interval into one version", async () => {
    const { save, versions, clock } = await setup({ "a.md": "one" });
    await save("a.md", "one\ntwo");
    clock.now += MINUTE;
    await save("a.md", "one\ntwo\nthree");
    const list = await versions("a.md");
    expect(texts(list)).toEqual(["one\ntwo\nthree", "one"]);
    expect(list[0].added).toBe(2);
    expect(list[0].time).toBe(clock.now);
  });

  test("starts a new version after the interval", async () => {
    const { save, versions, clock } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    clock.now += 6 * MINUTE;
    await save("a.md", "three");
    expect(texts(await versions("a.md"))).toEqual(["three", "two", "one"]);
  });

  test("keeps no version twice in a row", async () => {
    const { save, versions, vault } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    vault.history.seal("a.md");
    await save("a.md", "two");
    expect(texts(await versions("a.md"))).toEqual(["two", "one"]);
  });

  test("a sealed note starts a new version, of the given source", async () => {
    const { save, versions, vault } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    vault.history.seal("a.md", "restore");
    await save("a.md", "one");
    await save("a.md", "one!");
    const list = await versions("a.md");
    expect(texts(list)).toEqual(["one!", "one", "two", "one"]);
    expect(sources(list)).toEqual(["edit", "restore", "edit", "original"]);
  });

  test("rewrites by the vault are versions of their own", async () => {
    const { save, versions, vault } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    await vault.notes.write("a.md", "three", contentHash("two"), "rewrite");
    await vault.history.idle();
    expect(sources(await versions("a.md"))).toEqual([
      "rewrite",
      "edit",
      "original",
    ]);
  });

  test("keeps a change made by another program", async () => {
    const { save, versions, vault, platform } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    await platform.fs.writeTextAtomic(`${ROOT}/a.md`, "theirs");
    platform.watcher.emit({ kind: "modified", path: `${ROOT}/a.md` });
    await new Promise((resolve) => setTimeout(resolve, DELAY * 4));
    await vault.history.idle();
    const list = await versions("a.md");
    expect(texts(list)).toEqual(["theirs", "two", "one"]);
    expect(list[0].source).toBe("outside");
  });

  test("keeps an unseen outside change before the next save", async () => {
    const { save, versions, platform } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    await platform.fs.writeTextAtomic(`${ROOT}/a.md`, "theirs");
    await save("a.md", "mine");
    const list = await versions("a.md");
    expect(texts(list)).toEqual(["mine", "theirs", "two", "one"]);
    expect(list[1].source).toBe("outside");
  });

  test("turned off, keeps no new versions and keeps the old ones", async () => {
    const { vault, save, versions } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    vault.history.configure({ enabled: false });
    await save("a.md", "three");
    await save("b.md", "new");
    expect(texts(await versions("a.md"))).toEqual(["two", "one"]);
    expect(await versions("b.md")).toEqual([]);
    vault.history.configure({ enabled: true });
    await save("a.md", "four");
    // What was saved meanwhile comes as an outside change before it.
    expect(texts(await versions("a.md"))).toEqual([
      "four",
      "three",
      "two",
      "one",
    ]);
  });

  test("leaves out files that are not notes", async () => {
    const { save, vault } = await setup({ "a.txt": "one" });
    await save("a.txt", "two");
    expect(await vault.history.list("a.txt")).toEqual([]);
  });

  test("follows a note and a folder that move", async () => {
    const { save, versions, vault } = await setup({
      "a.md": "one",
      "f/b.md": "b",
    });
    await save("a.md", "two");
    await save("f/b.md", "b2");
    await vault.notes.rename("a.md", "c.md");
    await vault.folders.rename("f", "g");
    await vault.history.idle();
    expect(texts(await versions("c.md"))).toEqual(["two", "one"]);
    expect(await vault.history.list("a.md")).toEqual([]);
    expect(texts(await versions("g/b.md"))).toEqual(["b2", "b"]);
  });

  test("a named version is not gathered into", async () => {
    const { save, versions, vault } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    await vault.history.save("a.md", "two", "Draft");
    await save("a.md", "three");
    const list = await versions("a.md");
    expect(texts(list)).toEqual(["three", "two", "one"]);
    expect(list[1].label).toBe("Draft");
  });

  test("a version can be named and deleted", async () => {
    const { save, versions, vault, clock } = await setup({ "a.md": "a" });
    await save("a.md", "a\nb");
    clock.now += 10 * MINUTE;
    await save("a.md", "a\nb\nc");
    let list = await versions("a.md");
    await vault.history.rename(list[2].id, "Start");
    await vault.history.remove(list[1].id);
    list = await versions("a.md");
    expect(texts(list)).toEqual(["a\nb\nc", "a"]);
    expect(list[1].label).toBe("Start");
    // Counted again against the version now before it.
    expect(list[0].added).toBe(2);
  });

  test("tells when the versions of a note changed", async () => {
    const { save, vault } = await setup({ "a.md": "one" });
    const changed: string[] = [];
    vault.on("history", ({ path }) => changed.push(path));
    await save("a.md", "two");
    expect(changed).toContain("a.md");
  });

  test("is kept in the app data directory, by the vault id", async () => {
    const { save, vault, platform } = await setup({ "a.md": "one" });
    await save("a.md", "two");
    const name = `history-${contentHash(vault.id).slice(0, 16)}.db`;
    expect(platform.sql.raw(name, "data")).toBeDefined();
    expect(platform.sql.raw(name)).toBeUndefined();
  });

  test("a temporary history is in the cache and starts empty", async () => {
    const platform = createMemoryPlatform({ [`${ROOT}/a.md`]: "one" });
    await platform.fs.mkdir(ROOT);
    const options = { changeDelayMs: DELAY, temporaryHistory: true };
    const first = await Vault.open(ROOT, platform, options);
    await first.notes.write("a.md", "two", contentHash("one"));
    await first.history.idle();
    expect(await first.history.list("a.md")).toHaveLength(2);
    await first.history.close();
    first.close();
    const second = await Vault.open(ROOT, platform, options);
    expect(await second.history.list("a.md")).toEqual([]);
    const name = `history-${contentHash(ROOT).slice(0, 16)}.db`;
    expect(platform.sql.raw(name, "cache")).toBeDefined();
    second.close();
  });

  test("thins out old versions as new ones come", async () => {
    const { save, versions, clock } = await setup({ "a.md": "0" });
    for (let i = 1; i <= 4; i++) {
      await save("a.md", String(i));
      clock.now += 10 * MINUTE;
    }
    clock.now += 2 * DAY;
    await save("a.md", "5");
    // Four versions of the same hour two days ago: the newest stays.
    expect(texts(await versions("a.md"))).toEqual(["5", "4"]);
  });
});

describe("versionsToDrop", () => {
  const now = 100 * DAY;
  const row = (id: number, ago: number, label: string | null = null) => ({
    id,
    time: now - ago,
    label,
  });

  test("keeps everything of the last day", () => {
    const rows = [row(1, MINUTE), row(2, 2 * MINUTE), row(3, 23 * HOUR)];
    expect(versionsToDrop(rows, now, 30)).toEqual(new Set());
  });

  test("keeps one an hour for a week and one a day after", () => {
    const base = Math.floor((now - 2 * DAY) / HOUR) * HOUR;
    const old = Math.floor((now - 10 * DAY) / DAY) * DAY;
    const rows = [
      row(1, MINUTE),
      { id: 2, time: base + 30 * MINUTE, label: null },
      { id: 3, time: base + 10 * MINUTE, label: null },
      { id: 4, time: old + 5 * HOUR, label: null },
      { id: 5, time: old + 2 * HOUR, label: null },
    ];
    expect(versionsToDrop(rows, now, 30)).toEqual(new Set([3, 5]));
  });

  test("drops what is past keepDays, but not named versions or the newest", () => {
    const rows = [row(1, 40 * DAY), row(2, 41 * DAY, "Kept"), row(3, 42 * DAY)];
    expect(versionsToDrop(rows, now, 30)).toEqual(new Set([3]));
  });
});
