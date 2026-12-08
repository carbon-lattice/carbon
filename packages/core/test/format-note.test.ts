import { describe, expect, test } from "bun:test";
import {
  applyChanges,
  formatNote,
  type FormatRules,
} from "../src/parser/format-note";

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

  test("leaves a tidy note as it is", () => {
    const tidy =
      "# Title\n\nOne line\nand the next of the paragraph\n\n- a\n- b\n\n> quote\n";
    expect(formatNote(tidy)).toEqual([]);
  });

  test("leaves headings in code blocks, lists and quotes", () => {
    const tidy =
      "```\ntext\n# not a heading\n```\n\n- item\n  # in a list\n\n> # in a quote\n";
    expect(format(tidy)).toBe(tidy);
  });

  test("puts one blank line between the frontmatter and the body", () => {
    expect(format("---\ntitle: A\n---\n\n\n# Heading\nText")).toBe(
      "---\ntitle: A\n---\n\n# Heading\n\nText\n",
    );
    expect(format("---\ntitle: A\n---\n# Heading\n")).toBe(
      "---\ntitle: A\n---\n\n# Heading\n",
    );
    expect(formatNote("---\ntitle: A\n---\n\nText\n")).toEqual([]);
    expect(format("---\ntitle: A\n---\n\n\n")).toBe("---\ntitle: A\n---\n");
    expect(format("\n\nText\n")).toBe("Text\n");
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

  test("keeps two blank lines below an image the text goes round", () => {
    // The text goes on below the image from the second blank line.
    const below = "![Cat|left](cat.png)\n\n- one\n- two\n\n\nBelow it\n";
    expect(format(below)).toBe(below);
    expect(format("![Cat|right](cat.png)\n\n\nBelow it\n")).toBe(
      "![Cat|right](cat.png)\n\n\nBelow it\n",
    );
    // More than two become two; only the first pair counts.
    expect(
      format("![Cat|left](cat.png)\n\nBeside\n\n\n\nBelow\n\n\nMore\n"),
    ).toBe("![Cat|left](cat.png)\n\nBeside\n\n\nBelow\n\nMore\n");
  });

  test("keeps one blank line before what starts below an image anyway", () => {
    expect(format("![Cat|left](cat.png)\n\nBeside\n\n\n> Quote\n")).toBe(
      "![Cat|left](cat.png)\n\nBeside\n\n> Quote\n",
    );
    // Cleared by the quote: two blank lines after it become one.
    expect(format("![Cat|left](cat.png)\n\n> Quote\n\n\nText\n")).toBe(
      "![Cat|left](cat.png)\n\n> Quote\n\nText\n",
    );
  });

  test("makes two blank lines one with no image beside", () => {
    expect(format("![Cat](cat.png)\n\nText\n\n\nMore\n")).toBe(
      "![Cat](cat.png)\n\nText\n\nMore\n",
    );
  });

  test("leaves an image in the middle of text, a list or a quote", () => {
    const tidy =
      "Text with ![an icon](icon.png) in it\n\n- ![Cat](cat.png)\n- ![Dog](dog.png)\n\n> ![Cat](cat.png)\n";
    expect(format(tidy)).toBe(tidy);
  });

  test("lays out a table, not the block id under it", () => {
    expect(
      format("| Name | Kind |\n| - | - |\n| API | rules |\n^table\n"),
    ).toBe("| Name | Kind  |\n| ---- | ----- |\n| API  | rules |\n^table\n");
  });

  describe("one blank line between blocks", () => {
    test("more become one", () => {
      expect(format("One\n\n\n\nTwo\n")).toBe("One\n\nTwo\n");
      expect(format("- a\n- b\n\n\n\n1. c\n2. d\n")).toBe(
        "- a\n- b\n\n1. c\n2. d\n",
      );
      expect(format("Text\n\n\n- a\n\n\n\nMore\n")).toBe(
        "Text\n\n- a\n\nMore\n",
      );
    });

    test("one is put in where there is none", () => {
      expect(format("Text\n- a\n- b\n")).toBe("Text\n\n- a\n- b\n");
      expect(format("- a\n* b\n")).toBe("- a\n\n* b\n");
      expect(format("1. a\n- b\n")).toBe("1. a\n\n- b\n");
      expect(format("Text\n---\n")).toBe("Text\n---\n");
      expect(format("Text\n\n***\nMore\n")).toBe("Text\n\n***\n\nMore\n");
    });

    test("between all kinds of blocks", () => {
      expect(
        format(
          "# H\nText\n- item\n> quote\n\n```\ncode\n```\n| a |\n| - |\n%%\nnote\n%%\nEnd",
        ),
      ).toBe(
        "# H\n\nText\n\n- item\n\n> quote\n\n```\ncode\n```\n\n| a   |\n| --- |\n\n%%\nnote\n%%\n\nEnd\n",
      );
    });

    test("link reference definitions may stand together", () => {
      const tidy =
        "Text [a] and [b].\n\n[a]: https://a.example\n[b]: https://b.example\n";
      expect(format(tidy)).toBe(tidy);
    });
  });

  describe("inside a block", () => {
    test("more blank lines between the items of a list become one", () => {
      expect(format("- a\n\n\n- b\n\n\n\n- c\n")).toBe("- a\n\n- b\n\n- c\n");
      expect(format("- a\n    - b\n\n\n    - c\n")).toBe(
        "- a\n    - b\n\n    - c\n",
      );
    });

    test("a tight list stays tight, a loose one loose", () => {
      const tight = "- a\n- b\n- c\n";
      const loose = "- a\n\n- b\n\n- c\n";
      expect(format(tight)).toBe(tight);
      expect(format(loose)).toBe(loose);
    });

    test("the lines of a paragraph stay together", () => {
      const tidy = "One\ntwo\nthree\n";
      expect(format(tidy)).toBe(tidy);
    });

    test("code and block comments keep their blank lines", () => {
      const tidy =
        "```\na\n\n\n\nb\n```\n\n%%\nx\n\n\ny\n%%\n\n    indented\n\n\n    code\n";
      expect(format(tidy)).toBe(tidy);
    });

    test("code in a list item keeps its blank lines", () => {
      const tidy = "- item\n\n  ```\n  a\n\n\n  b\n  ```\n";
      expect(format(tidy)).toBe(tidy);
    });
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

describe("formatNote: the indent of nested lists", () => {
  const formatIn = (text: string, indent?: string) =>
    applyChanges(text, formatNote(text, {}, indent));

  test("a nested list goes one indent in, four spaces until told", () => {
    expect(formatIn("- a\n  - b\n")).toBe("- a\n    - b\n");
    expect(formatIn("- a\n  - b\n", "\t")).toBe("- a\n\t- b\n");
    expect(formatIn("- a\n    - b\n", "  ")).toBe("- a\n  - b\n");
  });

  test("leaves a list indented as it should be", () => {
    expect(formatIn("- a\n    - b\n- c\n")).toBe("- a\n    - b\n- c\n");
    expect(formatIn("- a\n\t- b\n", "\t")).toBe("- a\n\t- b\n");
  });

  test("each level one more", () => {
    expect(formatIn("- a\n  - b\n    - c\n- d\n")).toBe(
      "- a\n    - b\n        - c\n- d\n",
    );
  });

  test("never less far in than the text of the item", () => {
    expect(formatIn("1. a\n   - b\n", "  ")).toBe("1. a\n   - b\n");
  });

  test("a list of the note itself at the edge", () => {
    expect(formatIn("  - a\n  - b\n")).toBe("- a\n- b\n");
  });

  test("the rest of an item moves with its marker", () => {
    expect(formatIn("- a\n  - b\n    more\n")).toBe(
      "- a\n    - b\n      more\n",
    );
    expect(formatIn("- a\n  - b\n\n    ```\n    x\n      y\n    ```\n")).toBe(
      "- a\n    - b\n\n      ```\n      x\n        y\n      ```\n",
    );
  });

  test("a list in a quote stays as it is", () => {
    expect(formatIn("> - a\n>   - b\n")).toBe("> - a\n>   - b\n");
  });
});

describe("formatNote with rules off", () => {
  const formatWith = (text: string, rules: Partial<FormatRules>) =>
    applyChanges(text, formatNote(text, rules));

  test("start: blank lines at the start stay", () => {
    expect(formatWith("\n\nText\n", { start: false })).toBe("\n\nText\n");
    expect(formatWith("---\na: 1\n---\nText\n", { start: false })).toBe(
      "---\na: 1\n---\nText\n",
    );
  });

  test("end: the end stays as it is", () => {
    expect(formatWith("Text", { end: false })).toBe("Text");
    expect(formatWith("Text\n\n\n", { end: false })).toBe("Text\n\n\n");
  });

  test("start and end: a note of blank lines stays", () => {
    expect(formatWith("\n\n", { start: false, end: false })).toBe("\n\n");
  });

  test("blocks: none is put in between blocks, nor runs made one", () => {
    expect(formatWith("Text\n# Heading\n\n\nMore\n", { blocks: false })).toBe(
      "Text\n# Heading\n\n\nMore\n",
    );
  });

  test("inside: blank lines in a list stay", () => {
    expect(formatWith("- a\n\n\n- b\n", { inside: false })).toBe(
      "- a\n\n\n- b\n",
    );
    expect(formatWith("- a\n\n\n- b\n", {})).toBe("- a\n\n- b\n");
  });

  test("lists: nested lists keep their indent", () => {
    expect(formatWith("- a\n  - b\n", { lists: false })).toBe("- a\n  - b\n");
    expect(formatWith("- a\n  - b\n", {})).toBe("- a\n    - b\n");
  });

  test("tables: left as written", () => {
    const table = "| a | bb |\n|---|---|\n| ccc | d |\n";
    expect(formatWith(table, { tables: false })).toBe(table);
    expect(formatWith(table, {})).not.toBe(table);
  });

  test("comments: no space put around them", () => {
    expect(formatWith("a%%x%%b\n", { comments: false })).toBe("a%%x%%b\n");
    expect(formatWith("a%%x%%b\n", {})).toBe("a %%x%% b\n");
  });
});
