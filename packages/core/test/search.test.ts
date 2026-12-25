import { describe, expect, test } from "bun:test";
import {
  IndexStore,
  parseNote,
  Vault,
  type IndexEntry,
  type SearchHit,
  type SearchSort,
} from "../src/index";
import { readMarks } from "../src/search/marks";
import { firstMatch } from "../src/search/locate";
import { fold, foldSimple, spellings } from "../src/search/fold";
import { indexQuery } from "../src/search/filter";
import { propertyTest } from "../src/search/properties";
import { parseQuery } from "../src/search/query";
import { snippetAt } from "../src/search/source";
import { Search } from "../src/search/search";
import { createMemoryPlatform } from "./fakes";

/** The text of each note made by `note`, as `vault.notes.read` has it. */
const texts = new Map<string, string>();

const note = (path: string, text = ""): IndexEntry => {
  texts.set(path, text);
  return {
    note: parseNote(path, text),
    stamp: { mtime: 1, size: text.length, hash: "h" },
  };
};

/** `vault.search` over an index of these notes. */
async function searchOver(...entries: IndexEntry[]) {
  const store = await IndexStore.open(createMemoryPlatform(), "/v");
  await store.replaceNotes(entries);
  return new Search({
    index: async () => store,
    read: async (path) => {
      const text = texts.get(path);
      if (text === undefined) throw new Error(`No note: ${path}`);
      return text;
    },
    tree: async () => [],
  });
}

const paths = (hits: SearchHit[]) => hits.map((hit) => hit.path);

/** The parts of `text` that `ranges` cover. */
const parts = (text: string, ranges: { start: number; end: number }[]) =>
  ranges.map((r) => text.slice(r.start, r.end));

describe("search", () => {
  describe("parseQuery", () => {
    const word = (text: string) => ({ words: [text], open: true });

    test("reads words, phrases and paths apart", () => {
      expect(parseQuery('green "black tea" path:drinks')).toEqual({
        all: [
          word("green"),
          { words: ["black", "tea"], open: false },
          { path: "drinks" },
        ],
      });
      expect(parseQuery("well-known")).toEqual({
        all: [word("well"), word("known")],
      });
    });

    test("reads tags, with or without #, nested ones too", () => {
      expect(parseQuery("tag:idea tag:#Area/topic tag:a/")).toEqual({
        all: [{ tag: "idea" }, { tag: "Area/topic" }, { tag: "a/" }],
      });
    });

    test("takes a quoted path with spaces, and brackets in a path", () => {
      expect(parseQuery('path:"my notes/2026"')).toEqual({
        path: "my notes/2026",
      });
      expect(parseQuery("path:a(1)")).toEqual({ path: "a(1)" });
    });

    test("runs what is not closed to the end", () => {
      expect(parseQuery('"new ye')).toEqual({
        words: ["new", "ye"],
        open: true,
      });
      expect(parseQuery("(a b")).toEqual({ all: [word("a"), word("b")] });
      expect(parseQuery("[status:dra")).toEqual({
        property: "status",
        value: "dra",
      });
    });

    test("OR binds looser than words side by side, brackets tighter", () => {
      expect(parseQuery("a b OR c")).toEqual({
        any: [{ all: [word("a"), word("b")] }, word("c")],
      });
      expect(parseQuery("a (b OR c)")).toEqual({
        all: [word("a"), { any: [word("b"), word("c")] }],
      });
      expect(parseQuery("OR a OR")).toEqual(word("a"));
      expect(parseQuery("a or b")).toEqual({
        all: [word("a"), word("or"), word("b")],
      });
    });

    test("excludes with a dash right before", () => {
      expect(parseQuery('a -b -"c d" -tag:e')).toEqual({
        all: [
          word("a"),
          { not: word("b") },
          { not: { words: ["c", "d"], open: false } },
          { not: { tag: "e" } },
        ],
      });
      expect(parseQuery("a - b")).toEqual({ all: [word("a"), word("b")] });
    });

    test("gives an operator a word, a phrase or a group", () => {
      expect(parseQuery("file:(a OR b)")).toEqual({
        any: [{ file: "a" }, { file: "b" }],
      });
      expect(parseQuery("(path:a)")).toEqual({ path: "a" });
      expect(parseQuery("line:(a -b) section:c")).toEqual({
        all: [
          { line: { all: [word("a"), { not: word("b") }] } },
          { section: word("c") },
        ],
      });
      expect(parseQuery('task:a task-todo:"" task-done:b')).toEqual({
        all: [
          { task: "any", text: word("a") },
          { task: "todo", text: null },
          { task: "done", text: word("b") },
        ],
      });
    });

    test("reads regular expressions and properties", () => {
      expect(parseQuery("/a b\\/[/)]/ [Due date: >5] [done]")).toEqual({
        all: [
          { regex: "a b\\/[/)]" },
          { property: "Due date", value: ">5" },
          { property: "done", value: null },
        ],
      });
      // Paths and links are not.
      expect(parseQuery("/usr/bin")).toEqual({
        all: [word("usr"), word("bin")],
      });
      expect(parseQuery("[[note]]")).toEqual(word("note"));
    });

    test("leaves out empty parts and reads unknown operators as words", () => {
      expect(parseQuery('path: tag: tag:# line: task: "" title:x')).toEqual({
        all: [word("title"), word("x")],
      });
      for (const text of ["", '  "*-:() ', "path:", "tag:#", "-", "[]"]) {
        expect(parseQuery(text)).toBeNull();
      }
    });
  });

  describe("indexQuery", () => {
    const of = (text: string) => indexQuery(parseQuery(text)!, () => null);
    const match = (text: string) => of(text).match;

    test("asks for every word, or the start of it", () => {
      expect(match("Tea")).toBe('"tea"*');
      expect(match("Green tea")).toBe('("green"* AND "tea"*)');
    });

    test("asks for a phrase as written", () => {
      expect(match('"green tea"')).toBe('"green tea"');
      expect(match('"green te')).toBe('"green te"*');
    });

    test("never passes on FTS5 syntax", () => {
      expect(match("a :d NEAR(e) f*")).toBe(
        '("a"* AND "d"* AND "near"* AND "e"* AND "f"*)',
      );
    });

    test("keeps letters of any script and their marks", () => {
      expect(match("Привіт, café 42")).toBe(
        '("привіт"* AND "café"* AND "42"*)',
      );
    });

    test("asks for every spelling of look-alike letters", () => {
      expect(match("Ёлка tea")).toBe('(("елка"* OR "ёлка"*) AND "tea"*)');
      expect(match('"ёлка"')).toBe('("елка" OR "ёлка")');
    });

    test("puts alternatives and exclusions into one query", () => {
      expect(match("a OR b")).toBe('("a"* OR "b"*)');
      expect(match("a -b -c")).toBe('(("a"*) NOT ("b"* OR "c"*))');
    });

    test("filters by keys, with or without words", () => {
      expect(of("path:Проекты tag:Ёж file:X.md tea")).toEqual({
        match: '"tea"*',
        filters: [{ inPath: "проекты" }, { tagStart: "ёж" }, { inName: "x" }],
      });
      expect(of("path:x")).toEqual({
        match: null,
        filters: [{ inPath: "x" }],
      });
      expect(of("-a")).toEqual({
        match: null,
        filters: [{ not: { match: '"a"*' } }],
      });
    });

    test("leaves out what has no answer yet", () => {
      expect(of("a (/x/ OR path:y) -/z/")).toEqual({
        match: '"a"*',
        filters: [],
      });
    });
  });

  describe("propertyTest", () => {
    const fits = (typed: string, value: unknown) => propertyTest(typed)(value);

    test("text in it, whatever the case; quoted, all of it", () => {
      expect(fits("draf", "First DRAFT")).toBe(true);
      expect(fits('"draft"', "First draft")).toBe(false);
      expect(fits('"draft"', "Draft")).toBe(true);
      expect(fits("true", true)).toBe(true);
    });

    test("an item of a list, one of several values", () => {
      expect(fits('"b"', ["a", "b"])).toBe(true);
      expect(fits("x OR b", "b")).toBe(true);
      expect(fits("x OR y", ["a", "b"])).toBe(false);
    });

    test("compares numbers and dates", () => {
      expect(fits(">5", 10)).toBe(true);
      expect(fits(">5", 5)).toBe(false);
      expect(fits(">=5", "5")).toBe(true);
      expect(fits("<2026-02", "2026-01-31")).toBe(true);
      expect(fits("<=2026-01", "2026-01-31")).toBe(true);
      expect(fits(">5", "text")).toBe(false);
    });

    test("null is no value", () => {
      expect(fits("null", null)).toBe(true);
      expect(fits("null", "x")).toBe(false);
      expect(fits("x", null)).toBe(false);
    });
  });

  describe("snippetAt", () => {
    test("is the line of the match, cut short far from it", () => {
      const text = `one\n  - two words\n${"word ".repeat(30)}needle ${"more ".repeat(40)}`;
      const at = text.indexOf("words");
      expect(snippetAt(text, { start: at, end: at + 5 })).toEqual({
        text: "- two words",
        matches: [{ start: 6, end: 11 }],
      });
      const start = text.indexOf("needle");
      const long = snippetAt(text, { start, end: start + 6 });
      expect(long.text).toMatch(/^…word .*…$/);
      expect(parts(long.text, long.matches)).toEqual(["needle"]);
    });
  });

  describe("spellings", () => {
    test("is the word in lower case without look-alike letters", () => {
      expect(spellings("Привіт")).toEqual(["привіт"]);
    });

    test("tries each look-alike letter both ways", () => {
      expect(spellings("ежё")).toEqual(["еже", "ежё", "ёже", "ёжё"]);
      expect(spellings("Łódź").sort()).toEqual(["lódź", "łódź"]);
    });

    test("keeps to three spellings for a word with many", () => {
      expect(spellings("lllll")).toEqual(["lllll", "łłłłł"]);
      expect(spellings("ellelle")).toEqual(["ellelle", "ełłełłe"]);
      expect(spellings("łlłlł")).toEqual(["łlłlł", "lllll", "łłłłł"]);
    });
  });

  describe("fold", () => {
    test("folds case and Latin diacritics, keeping offsets", () => {
      const folded = fold("Ça Été");
      expect(folded.text).toBe("ca ete");
      expect(folded.offsets).toEqual([0, 1, 2, 3, 4, 5]);
    });

    test("drops a mark written apart after a Latin letter", () => {
      const folded = fold("e\u0301x");
      expect(folded.text).toBe("ex");
      expect(folded.offsets).toEqual([0, 2]);
    });

    test("keeps the marks of other scripts", () => {
      expect(fold("Йод їжак").text).toBe("йод їжак");
    });

    test("is the same the fast way, where there is one", () => {
      for (const text of ["Plain TEXT, x=1", "Ёлка — «Їжак», Йод…", "ҐЄ"]) {
        const { text: folded, offsets } = fold(text);
        expect(foldSimple(text)).toBe(folded);
        expect(offsets).toEqual([...folded].map((_, i) => i));
      }
      for (const text of ["café", "Łódź", "и\u0306"]) {
        expect(foldSimple(text)).toBeNull();
      }
    });

    test("makes look-alike letters plain", () => {
      expect(fold("Ёлка Łódź").text).toBe("елка lodz");
    });
  });

  describe("readMarks", () => {
    test("takes the marks out and tells where they were", () => {
      expect(readMarks("a \u0002bc\u0003 d\u0002e\u0003")).toEqual({
        text: "a bc de",
        matches: [
          { start: 2, end: 4 },
          { start: 6, end: 7 },
        ],
      });
    });

    test("puts a text on one line when asked", () => {
      expect(readMarks("\n one\n\n\u0002two\u0003  three \n", true)).toEqual({
        text: "one two three",
        matches: [{ start: 4, end: 7 }],
      });
      expect(readMarks("a\nb").text).toBe("a\nb");
    });

    test("ignores marks without a pair", () => {
      expect(readMarks("a\u0003b\u0002c")).toEqual({
        text: "abc",
        matches: [],
      });
    });
  });

  describe("firstMatch", () => {
    test("finds the first word that starts with a word searched for", () => {
      const text = "Notes about trees. A tree grows.";
      expect(firstMatch(text, "tree")).toBe(text.indexOf("trees"));
      expect(firstMatch(text, "grow notes")).toBe(0);
    });

    test("ignores case, in any script", () => {
      expect(firstMatch("Мій Сад", "сад")).toBe(4);
      expect(firstMatch("A GARDEN", "garden")).toBe(2);
    });

    test("only at the start of a word", () => {
      expect(firstMatch("a subtree, a tree", "tree")).toBe(13);
      expect(firstMatch("subtree", "tree")).toBeNull();
    });

    test("skips the frontmatter", () => {
      const text = "---\ntags: tree\n---\nA tree";
      expect(firstMatch(text, "tree")).toBe(text.lastIndexOf("tree"));
    });

    test("ignores Latin diacritics and look-alike letters", () => {
      expect(firstMatch("Un café crème", "creme")).toBe(8);
      expect(firstMatch("Une cafe\u0301 ici", "café ici")).toBe(4);
      expect(firstMatch("Жила-была Ёлка", "елк")).toBe(10);
      expect(firstMatch("w Łodzi", "lodz")).toBe(2);
      expect(firstMatch("мой", "мои")).toBeNull();
    });

    test("finds a phrase, not its words apart", () => {
      const text = "black and tea, then black tea";
      expect(firstMatch(text, '"black tea"')).toBe(text.lastIndexOf("black"));
      expect(firstMatch("black teapot", '"black tea"')).toBeNull();
      expect(firstMatch("black teapot", '"black tea')).toBe(0);
    });

    test("does not look for a path filter", () => {
      expect(firstMatch("the dir here", "path:dir")).toBeNull();
      expect(firstMatch("the dir here", "path:dir here")).toBe(8);
    });

    test("is null without a match or a word", () => {
      expect(firstMatch("text", "other")).toBeNull();
      expect(firstMatch("text", " *- ")).toBeNull();
      expect(firstMatch("", "text")).toBeNull();
    });
  });

  describe("non-English text", () => {
    test("Cyrillic: any case, by the start of a word", async () => {
      const search = await searchOver(note("a.md", "Привет МИР, как дела"));
      expect(paths(await search.query("мир"))).toEqual(["a.md"]);
      expect(paths(await search.query("ПРИВ"))).toEqual(["a.md"]);
      expect(await search.query("ривет")).toEqual([]);
    });

    test("е and ё find each other, and the word is highlighted", async () => {
      const search = await searchOver(
        note("a.md", "Ёлка в лесу"),
        note("b.md", "Новая елка"),
      );
      const hits = await search.query("елка");
      expect(paths(hits).sort()).toEqual(["a.md", "b.md"]);
      const a = hits.find((hit) => hit.path === "a.md");
      expect(a && parts(a.snippet, a.snippetMatches)).toEqual(["Ёлка"]);
      expect(paths(await search.query("ёлка")).sort()).toEqual([
        "a.md",
        "b.md",
      ]);
    });

    test("й is not и, ї is not і", async () => {
      const search = await searchOver(
        note("a.md", "мой дом"),
        note("b.md", "Їжак і кіт"),
      );
      expect(await search.query("мои")).toEqual([]);
      expect(paths(await search.query("мой"))).toEqual(["a.md"]);
      expect(await search.query("іжак")).toEqual([]);
      expect(paths(await search.query("їжак"))).toEqual(["b.md"]);
    });

    test("Latin diacritics and ł do not matter", async () => {
      const search = await searchOver(
        note("a.md", "Jadę do Łodzi, zażółć gęślą jaźń"),
        note("b.md", "Über die Brücke"),
      );
      expect(paths(await search.query("lodzi zazolc"))).toEqual(["a.md"]);
      expect(paths(await search.query("łodzi"))).toEqual(["a.md"]);
      expect(paths(await search.query("uber brucke"))).toEqual(["b.md"]);
    });

    test("tells where to open a hit found in another spelling", async () => {
      const text = "# Зима\n\nНа площади стоит Ёлка.";
      const search = await searchOver(note("a.md", text));
      expect(await search.locate("a.md", "елка")).toBe(text.indexOf("Ёлка"));
    });
  });

  describe("query", () => {
    test("finds notes with every word, in the title or the body", async () => {
      const search = await searchOver(
        note("Green tea.md", "Brew it short."),
        note("Coffee.md", "Green beans, roasted."),
        note("Tea.md", "Black and green."),
      );
      expect(paths(await search.query("green tea")).sort()).toEqual([
        "Green tea.md",
        "Tea.md",
      ]);
      expect(await search.query("green milk")).toEqual([]);
    });

    test("finds a word by its start, ignoring case", async () => {
      const search = await searchOver(note("a.md", "Searching NOTES"));
      expect(paths(await search.query("sea"))).toEqual(["a.md"]);
      expect(paths(await search.query("notes"))).toEqual(["a.md"]);
      expect(await search.query("arch")).toEqual([]);
    });

    test("puts a match in the title before one in the body", async () => {
      const search = await searchOver(
        note("Body.md", "Garden garden garden, all about the garden."),
        note("Garden.md", "Where things grow."),
      );
      const hits = await search.query("garden");
      expect(paths(hits)).toEqual(["Garden.md", "Body.md"]);
      expect(hits[0].score).toBeGreaterThan(hits[1].score);
    });

    test("ranks a note with more of the word above one with less", async () => {
      const search = await searchOver(
        note("a.md", "One mention of rust, then other things entirely."),
        note("b.md", "Rust, rust and rust."),
      );
      expect(paths(await search.query("rust"))).toEqual(["b.md", "a.md"]);
    });

    test("highlights the matches in the title and the snippet", async () => {
      const text = "# Plans\n\nThis year the garden gets **tomatoes**.";
      const search = await searchOver(note("Garden plans.md", text));
      const [hit] = await search.query("garden toma");

      expect(hit.title).toBe("Garden plans");
      expect(parts(hit.title, hit.titleMatches)).toEqual(["Garden"]);
      expect(hit.snippet).toBe("Plans This year the garden gets tomatoes.");
      expect(parts(hit.snippet, hit.snippetMatches)).toEqual([
        "garden",
        "tomatoes",
      ]);
    });

    test("cuts a long body short around the match", async () => {
      const filler = Array.from({ length: 100 }, (_, i) => `w${i}`).join(" ");
      const search = await searchOver(
        note("a.md", `${filler} needle ${filler}`),
      );
      const [hit] = await search.query("needle");

      expect(hit.snippet.startsWith("…")).toBe(true);
      expect(hit.snippet.endsWith("…")).toBe(true);
      expect(hit.snippet.split(" ").length).toBeLessThanOrEqual(16);
      expect(parts(hit.snippet, hit.snippetMatches)).toEqual(["needle"]);
    });

    test("shows the start of the body when only the title matches", async () => {
      const search = await searchOver(note("Recipes.md", "Soup.\n\nBread."));
      const [hit] = await search.query("recipes");
      expect(hit.snippet).toBe("Soup. Bread.");
      expect(hit.snippetMatches).toEqual([]);
    });

    test("finds a phrase only as written", async () => {
      const search = await searchOver(
        note("a.md", "We drink black tea."),
        note("b.md", "Tea, not black coffee."),
      );
      expect(paths(await search.query('"black tea"'))).toEqual(["a.md"]);
      expect(paths(await search.query("black tea")).sort()).toEqual([
        "a.md",
        "b.md",
      ]);
      const [hit] = await search.query('"black tea"');
      expect(parts(hit.snippet, hit.snippetMatches)).toEqual(["black tea"]);
    });

    test("filters by path, ignoring case", async () => {
      const search = await searchOver(
        note("Проекты/Carbon.md", "notes app"),
        note("archive/Carbon old.md", "notes app"),
        note("Notes.md", "app"),
      );
      expect(paths(await search.query("app path:проекты"))).toEqual([
        "Проекты/Carbon.md",
      ]);
      expect(paths(await search.query("path:carbon app")).sort()).toEqual([
        "archive/Carbon old.md",
        "Проекты/Carbon.md",
      ]);
      expect(paths(await search.query('path:"carbon old"'))).toEqual([
        "archive/Carbon old.md",
      ]);
    });

    test("filters by the start of a tag, ignoring case", async () => {
      const search = await searchOver(
        note("a.md", "app #Area"),
        note("b.md", "app #area/topic"),
        note("c.md", "---\ntags: [areas, other]\n---\napp"),
        note("d.md", "app, area is a word here #other/area"),
      );
      expect(paths(await search.query("app tag:area")).sort()).toEqual([
        "a.md",
        "b.md",
        "c.md",
      ]);
      expect(paths(await search.query("tag:are tag:#OTH"))).toEqual(["c.md"]);
      expect(paths(await search.query("tag:#AREA/top"))).toEqual(["b.md"]);
      expect(paths(await search.query("tag:area/")).sort()).toEqual(["b.md"]);
      expect(paths(await search.query("tag:other/ app"))).toEqual(["d.md"]);
      expect(paths(await search.query("tag:topic"))).toEqual([]);
      expect(paths(await search.query("tag:area path:b"))).toEqual(["b.md"]);
    });

    test("lists the notes of a path without words", async () => {
      const long = "word ".repeat(40);
      const search = await searchOver(
        note("dir/b.md", "Second"),
        note("dir/a.md", long),
        note("other.md", "x"),
      );
      const hits = await search.query("path:dir/");
      expect(paths(hits)).toEqual(["dir/a.md", "dir/b.md"]);
      expect(hits[0].snippet.endsWith("…")).toBe(true);
      expect(hits[0].snippet.length).toBeLessThanOrEqual(121);
      expect(hits[1]).toMatchObject({ snippet: "Second", snippetMatches: [] });
    });

    test("takes what the user types as plain words", async () => {
      const search = await searchOver(
        note("a.md", 'He said "or" -- title: not NEAR'),
      );
      for (const text of ['"or"', "-- title:", "NOT near", "or*", "(near"]) {
        expect(paths(await search.query(text))).toEqual(["a.md"]);
      }
    });

    test("either word, and without a word", async () => {
      const search = await searchOver(
        note("a.md", "tea with milk #x"),
        note("b.md", "coffee with milk"),
        note("c.md", "water"),
      );
      const found = async (text: string) =>
        paths(await search.query(text)).sort();
      expect(await found("tea OR coffee")).toEqual(["a.md", "b.md"]);
      expect(await found("milk -tea")).toEqual(["b.md"]);
      expect(await found("-milk")).toEqual(["c.md"]);
      expect(await found("water OR tag:x")).toEqual(["a.md", "c.md"]);
      expect(await found("milk (tag:x OR path:c)")).toEqual(["a.md"]);
      expect(await found("milk -(tag:x OR path:c)")).toEqual(["b.md"]);
    });

    test("filters by the name of the file, not its folder", async () => {
      const search = await searchOver(
        note("Чай/Вода.md", "x"),
        note("Зелёный чай.md", "x"),
      );
      expect(paths(await search.query("file:чай"))).toEqual(["Зелёный чай.md"]);
    });

    test("filters by properties, tags and aliases among them", async () => {
      const search = await searchOver(
        note("a.md", "---\nСтатус: Черновик\nrating: 7\n---\nx"),
        note("b.md", "---\nстатус: Готово\ntags: [t]\naliases: [Bee]\n---\nx"),
        note("c.md", "x"),
      );
      const found = async (text: string) => paths(await search.query(text));
      expect(await found("[статус]")).toEqual(["a.md", "b.md"]);
      expect(await found("[статус:черн]")).toEqual(["a.md"]);
      expect(await found("x -[статус]")).toEqual(["c.md"]);
      expect(await found("[rating:>5]")).toEqual(["a.md"]);
      expect(await found("[tags]")).toEqual(["b.md"]);
      expect(await found("[aliases:bee]")).toEqual(["b.md"]);
      expect(await found("[none:x]")).toEqual([]);
    });

    test("looks in a line, a section and a task", async () => {
      const search = await searchOver(
        note("a.md", "# One\ntea milk\n\n# Two\nsugar\n\n- [ ] Buy tea"),
        note("b.md", "# One\ntea\nmilk\nsugar\n\n- [x] Buy tea"),
        note("c.md", "```\n- [ ] tea\n# milk\n```"),
      );
      const found = async (text: string) =>
        paths(await search.query(text)).sort();
      expect(await found("line:(tea milk)")).toEqual(["a.md"]);
      expect(await found("line:(tea -milk)")).toEqual(["a.md", "b.md", "c.md"]);
      expect(await found("section:(milk sugar)")).toEqual(["b.md"]);
      expect(await found("section:(milk sugar) OR file:c")).toEqual([
        "b.md",
        "c.md",
      ]);
      expect(await found("task:tea")).toEqual(["a.md", "b.md"]);
      expect(await found('task-todo:""')).toEqual(["a.md"]);
      expect(await found("task-done:buy")).toEqual(["b.md"]);
      expect(await found("tea -task:buy")).toEqual(["c.md"]);

      const [hit] = await search.query("task-todo:tea");
      expect(hit.snippet).toBe("- [ ] Buy tea");
      expect(parts(hit.snippet, hit.snippetMatches)).toEqual(["tea"]);
      const text = texts.get("a.md")!;
      expect(await search.locate("a.md", "task-todo:tea")).toBe(
        text.lastIndexOf("tea"),
      );
    });

    test("looks for a regular expression in the Markdown", async () => {
      const search = await searchOver(
        note("a.md", "---\nd: 2026-01-02\n---\nНа Дату 2026-12-24"),
        note("b.md", "2026"),
      );
      const [hit, ...rest] = await search.query("/дату \\d{4}-\\d\\d/");
      expect(rest).toEqual([]);
      expect(parts(hit.snippet, hit.snippetMatches)).toEqual(["Дату 2026-12"]);
      expect(await search.query("/-01-/")).toEqual([]);
      await expect(search.query("/a(/")).rejects.toMatchObject({
        code: "badRegex",
      });
    });

    test("stops when the answer is not wanted any more", async () => {
      const search = await searchOver(note("a.md", "x"));
      expect(await search.query("/x/", { isStale: () => true })).toEqual([]);
    });

    test("sorts by name and by when a note changed", async () => {
      const at = (path: string, mtime: number): IndexEntry => {
        const entry = note(path, "word");
        return { ...entry, stamp: { ...entry.stamp, mtime } };
      };
      const search = await searchOver(
        at("z/b.md", 3),
        at("A.md", 1),
        at("c.md", 2),
      );
      const sorted = async (text: string, sort: SearchSort, limit = 9) =>
        paths(await search.query(text, { sort, limit }));
      for (const text of ["word", "-other"]) {
        expect(await sorted(text, "name-asc")).toEqual([
          "A.md",
          "z/b.md",
          "c.md",
        ]);
        expect(await sorted(text, "name-desc", 1)).toEqual(["c.md"]);
        expect(await sorted(text, "modified-desc", 2)).toEqual([
          "z/b.md",
          "c.md",
        ]);
        expect(await sorted(text, "modified-asc")).toEqual([
          "A.md",
          "c.md",
          "z/b.md",
        ]);
      }
    });

    test("returns at most `limit` hits, the best ones", async () => {
      const search = await searchOver(
        note("a.md", "word"),
        note("Word.md", "word"),
        note("c.md", "word"),
      );
      expect(paths(await search.query("word", { limit: 1 }))).toEqual([
        "Word.md",
      ]);
      expect(await search.query("word")).toHaveLength(3);
    });

    test("finds nothing for text without words", async () => {
      const search = await searchOver(note("a.md", "text"));
      expect(await search.query("")).toEqual([]);
      expect(await search.query(" *:- ")).toEqual([]);
    });

    test("tells where to open a hit", async () => {
      const text = "# Intro\n\nSome words, then the needle.";
      const search = await searchOver(note("Needle.md", text), note("b.md"));
      expect(await search.locate("Needle.md", "needle")).toBe(
        text.indexOf("needle"),
      );
      expect(await search.locate("b.md", "needle")).toBeNull();
      await expect(search.locate("missing.md", "needle")).rejects.toThrow();
    });

    test("searches a whole vault opened as one", async () => {
      const root = "/v";
      const platform = createMemoryPlatform({
        [`${root}/Ideas.md`]: "Search the notes",
        [`${root}/dir/Other.md`]: "Nothing here",
      });
      const vault = await Vault.open(root, platform);
      await vault.indexed();

      expect(paths(await vault.search.query("search"))).toEqual(["Ideas.md"]);
      expect(paths(await vault.search.query("other"))).toEqual([
        "dir/Other.md",
      ]);
      vault.close();
    });
  });
});
