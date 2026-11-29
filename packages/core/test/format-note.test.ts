import { describe, expect, test } from "bun:test";
import { applyChanges, formatNote } from "../src/parser/format-note";

const format = (text: string) => applyChanges(text, formatNote(text));

describe("formatNote", () => {
  test("drops blank lines at the start", () => {
    expect(format("\n\n  \nText\n")).toBe("Text\n");
  });

  test("ends in one line break", () => {
    expect(format("Text")).toBe("Text\n");
    expect(format("Text\n\n\n  \n")).toBe("Text\n");
    expect(format("")).toBe("");
    expect(format("\n\n")).toBe("");
  });

  test("puts one blank line around a heading", () => {
    expect(format("Text\n# Heading\nMore\n")).toBe(
      "Text\n\n# Heading\n\nMore\n",
    );
    expect(format("Text\n\n\n## Heading\n\n\n\nMore\n")).toBe(
      "Text\n\n## Heading\n\nMore\n",
    );
    expect(format("# One\n## Two\n")).toBe("# One\n\n## Two\n");
  });

  test("puts no blank line above a heading at the start", () => {
    expect(format("\n\n# Heading\nText")).toBe("# Heading\n\nText\n");
  });

  test("takes a setext heading as one", () => {
    expect(format("Text\n\nTitle\n=====\nMore\n")).toBe(
      "Text\n\nTitle\n=====\n\nMore\n",
    );
  });

  test("keeps other blank lines as they are", () => {
    const tidy = "One\n\n\nTwo\nThree\n";
    expect(formatNote(tidy)).toEqual([]);
  });

  test("leaves headings in code blocks, lists and quotes", () => {
    const tidy =
      "```\ntext\n# not a heading\n```\n\n- item\n  # in a list\n\n> # in a quote\n";
    expect(format(tidy)).toBe(tidy);
  });

  test("starts the body right below the frontmatter", () => {
    expect(format("---\ntitle: A\n---\n\n\n# Heading\nText")).toBe(
      "---\ntitle: A\n---\n# Heading\n\nText\n",
    );
    expect(format("---\ntitle: A\n---\n\n\n")).toBe("---\ntitle: A\n---\n");
  });

  test("puts one blank line around a table", () => {
    // A line of text right below a table is a row of it (GFM): only a
    // block that ends the table, as a quote, can stand there.
    expect(format("Text\n| A   |\n| --- |\n| 1   |\n> Quote\n")).toBe(
      "Text\n\n| A   |\n| --- |\n| 1   |\n\n> Quote\n",
    );
    expect(format("| A   |\n| --- |\n\n\n\nMore\n")).toBe(
      "| A   |\n| --- |\n\nMore\n",
    );
  });

  test("puts one blank line around a quote and a callout", () => {
    expect(format("Text\n\n> Quote\n\n\nMore\n")).toBe(
      "Text\n\n> Quote\n\nMore\n",
    );
    expect(format("# Title\n> [!tip] Tip\n> Text\n\n\n\nMore\n")).toBe(
      "# Title\n\n> [!tip] Tip\n> Text\n\nMore\n",
    );
  });

  test("puts one blank line around a code block, its lines left", () => {
    expect(format("Text\n```js\na\n\n\nb\n```\nMore\n")).toBe(
      "Text\n\n```js\na\n\n\nb\n```\n\nMore\n",
    );
    expect(format("Text\n~~~\ncode\n~~~\n\n\n- item\n")).toBe(
      "Text\n\n~~~\ncode\n~~~\n\n- item\n",
    );
  });

  test("puts one blank line around an image alone on its line", () => {
    expect(format("Text\n![Cat](cat.png)\nMore\n")).toBe(
      "Text\n\n![Cat](cat.png)\n\nMore\n",
    );
    expect(format("![Cat](cat.png)\n\n\nMore\n")).toBe(
      "![Cat](cat.png)\n\nMore\n",
    );
  });

  test("puts one blank line around an image the text goes round", () => {
    expect(format("Text\n![Cat|right|300](cat.png)\nBeside it\n")).toBe(
      "Text\n\n![Cat|right|300](cat.png)\n\nBeside it\n",
    );
    expect(format("Text\n\n![Cat|left](cat.png)\n\nBeside it\n")).toEqual(
      "Text\n\n![Cat|left](cat.png)\n\nBeside it\n",
    );
  });

  test("leaves an image in the middle of text, a list or a quote", () => {
    const tidy =
      "Text with ![an icon](icon.png) in it\n- ![Cat](cat.png)\n\n> ![Cat](cat.png)\n";
    expect(format(tidy)).toBe(tidy);
  });

  test("lays out a table, not the block id under it", () => {
    expect(
      format("| Name | Kind |\n| - | - |\n| API | rules |\n^table\n"),
    ).toBe("| Name | Kind  |\n| ---- | ----- |\n| API  | rules |\n^table\n");
  });

  test("puts one blank line around a block comment", () => {
    expect(format("Text\n%%\nhidden\n%%\nMore\n")).toBe(
      "Text\n\n%%\nhidden\n%%\n\nMore\n",
    );
    expect(format("Text\n\n\n%% one %%\n\n\nMore\n")).toBe(
      "Text\n\n%% one %%\n\nMore\n",
    );
  });

  test("puts a space each side of a comment in a line", () => {
    expect(format("a%%note%%b\n")).toBe("a %%note%% b\n");
    expect(format("a %%note%% b\n")).toBe("a %%note%% b\n");
    // Not at the edge of a line, nor against brackets and signs.
    expect(format("%%note%%b\n")).toBe("%%note%% b\n");
    expect(format("end%%note%%.\n")).toBe("end %%note%%.\n");
    expect(format("(%%note%%)\n")).toBe("(%%note%%)\n");
    // In a list and a quote too; in code, never.
    expect(format("- a%%b%%c\n")).toBe("- a %%b%% c\n");
    expect(format("`a%%b%%c`\n")).toBe("`a%%b%%c`\n");
  });

  test("puts the spaces in at their place with \\r\\n", () => {
    expect(format("one\r\ntwo%%c%%three\r\n")).toBe(
      "one\r\ntwo %%c%% three\r\n",
    );
  });

  test("keeps the line breaks of the note", () => {
    expect(format("\r\nText\r\n# Heading\r\nMore")).toBe(
      "Text\r\n\r\n# Heading\r\n\r\nMore\r\n",
    );
  });

  test("changes only the lines it tidies", () => {
    const text = "Text\n# Heading\nMore\n";
    expect(formatNote(text)).toEqual([
      { from: 4, to: 4, insert: "\n" },
      { from: 14, to: 14, insert: "\n" },
    ]);
  });
});
