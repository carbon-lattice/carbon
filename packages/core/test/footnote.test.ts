import { describe, expect, test } from "bun:test";
import {
  applyChanges,
  footnoteText,
  formatNote,
  markdownParser,
  noteFootnotes,
  parseNote,
} from "../src/index";

/** The footnote nodes of a text, as written, in order. */
function nodes(text: string): [string, string][] {
  const found: [string, string][] = [];
  markdownParser.parse(text).iterate({
    enter(node) {
      if (
        /^(FootnoteReference|InlineFootnote|FootnoteDefinition)$/.test(
          node.name,
        )
      ) {
        found.push([node.name, text.slice(node.from, node.to)]);
      }
    },
  });
  return found;
}

function footnotes(text: string) {
  const read = (from: number, to: number) => text.slice(from, to);
  return noteFootnotes(markdownParser.parse(text), read);
}

describe("footnote grammar", () => {
  test("a reference and its definition", () => {
    expect(nodes("Text[^1].\n\n[^1]: The note.")).toEqual([
      ["FootnoteReference", "[^1]"],
      ["FootnoteDefinition", "[^1]: The note."],
    ]);
  });

  test("a label is anything but spaces and brackets", () => {
    expect(nodes("a[^note-a] b[^x y] c[^]")).toEqual([
      ["FootnoteReference", "[^note-a]"],
    ]);
  });

  test("is no Markdown link, and its definition no link reference", () => {
    const tree = markdownParser.parse("a[^1]\n\n[^1]: b");
    const names: string[] = [];
    tree.iterate({ enter: (node) => void names.push(node.name) });
    expect(names).not.toContain("Link");
    expect(names).not.toContain("LinkReference");
  });

  test("an inline footnote holds Markdown, links in it too", () => {
    expect(nodes("a^[see *this* [x](y) [[Note]]] b")).toEqual([
      ["InlineFootnote", "^[see *this* [x](y) [[Note]]]"],
    ]);
    // Unclosed, it is text.
    expect(nodes("a ^[open")).toEqual([]);
  });

  test("a definition goes on over indented lines and blank lines", () => {
    const text = "[^1]: One\n    two\n\n    - a list\nAfter\n\nPara";
    expect(nodes(text)).toEqual([
      ["FootnoteDefinition", "[^1]: One\n    two\n\n    - a list\nAfter"],
    ]);
  });

  test("definitions stand one under another", () => {
    expect(nodes("[^1]: One\n[^2]: Two\ntext\n[^3]: Three")).toEqual([
      ["FootnoteDefinition", "[^1]: One"],
      ["FootnoteDefinition", "[^2]: Two\ntext"],
      ["FootnoteDefinition", "[^3]: Three"],
    ]);
  });

  test("a definition starts at the top level only", () => {
    expect(nodes("> a\n> [^1]: quoted")).toEqual([
      ["FootnoteReference", "[^1]"],
    ]);
    expect(nodes("- a\n  [^1]: listed")).toEqual([
      ["FootnoteReference", "[^1]"],
    ]);
    expect(nodes("    [^1]: code")).toEqual([]);
  });

  test("not inside code", () => {
    expect(nodes("`[^1]`\n\n```\n[^1]: x\n```")).toEqual([]);
  });
});

describe("noteFootnotes", () => {
  test("numbers footnotes by their first reference", () => {
    const found = footnotes(
      "b[^b] a[^a] i^[inline] b[^b] m[^missing]\n\n[^a]: A\n[^b]: B",
    );
    expect([...found.numbers]).toEqual([
      ["b", 1],
      ["a", 2],
    ]);
    expect([...found.inline.values()]).toEqual([3]);
    expect(found.references.get("b")).toEqual([1, 24]);
    expect(found.numbers.has("missing")).toBe(false);
  });

  test("the first of two definitions of a label wins", () => {
    const text = "x[^1]\n\n[^1]: First\n[^1]: Second";
    const definition = footnotes(text).definitions.get("1");
    expect(definition?.from).toBe(text.indexOf("[^1]: First"));
  });

  test("the text of a definition, its indent taken off", () => {
    const text = "[^1]:   One\n    two\n\n\t- three\n";
    const read = (from: number, to: number) => text.slice(from, to);
    const definition = footnotes(text).definitions.get("1");
    expect(definition && footnoteText(definition, read)).toBe(
      "One\ntwo\n\n- three",
    );
  });
});

describe("footnotes in the index", () => {
  test("a reference is no text; the footnote's text is", () => {
    const note = parseNote(
      "n.md",
      "Text[^1] and^[an *inline* one].\n\n[^1]: The [[Other]] note #tag",
    );
    expect(note.plainText).toBe("Text and an inline one.\nThe Other note #tag");
    expect(note.links.map((link) => link.target)).toEqual(["Other"]);
    expect(note.tags).toEqual(["tag"]);
  });
});

describe("formatNote and footnotes", () => {
  const format = (text: string) => applyChanges(text, formatNote(text));

  test("definitions stay one under another", () => {
    expect(format("a[^1][^2]\n[^1]: One\n[^2]: Two\n")).toBe(
      "a[^1][^2]\n\n[^1]: One\n[^2]: Two\n",
    );
  });

  test("a blank line between a definition and other blocks", () => {
    expect(format("[^1]: One\n\n\n# Heading\n")).toBe(
      "[^1]: One\n\n# Heading\n",
    );
  });
});
