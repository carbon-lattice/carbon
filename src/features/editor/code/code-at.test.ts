import { beforeAll, describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { EditorState } from "@codemirror/state";
import { codeAt } from "./code-at";

/** The code where `|` is in `doc`. */
function code(doc: string) {
  const pos = doc.indexOf("|");
  const state = EditorState.create({
    doc: doc.slice(0, pos) + doc.slice(pos + 1),
    extensions: [markdown({ base: markdownLanguage })],
  });
  return codeAt(state, pos);
}

/** The lines selected between `[` and `]` in `doc`, the menu opened at `[`. */
function selectedLines(doc: string) {
  const from = doc.indexOf("[");
  const to = doc.indexOf("]") - 1;
  const state = EditorState.create({
    doc: doc.replace("[", "").replace("]", ""),
    extensions: [markdown({ base: markdownLanguage })],
  });
  return codeAt(state, from, { from, to })?.lines ?? null;
}

describe("codeAt", () => {
  test("inline code, without its backticks", () => {
    expect(code("Run `bun |test` now")).toEqual({
      text: "bun test",
      block: false,
      line: null,
      lines: null,
      bare: null,
    });
    expect(code("Run `|x`")?.text).toBe("x");
    expect(code("A `` a ` b| `` c")?.text).toBe("a ` b");
  });

  test("a fenced block, without its fences", () => {
    expect(code("```js\nconst a = 1;|\nconst b = 2;\n```")).toEqual({
      text: "const a = 1;\nconst b = 2;",
      block: true,
      line: "const a = 1;",
      lines: null,
      bare: null,
    });
    // On the fence itself too, and in a block that is not closed.
    expect(code("|```\nx\n```")?.text).toBe("x");
    expect(code("~~~\n|a\n  b")?.text).toBe("a\n  b");
    expect(code("```\n|```")?.text).toBe("");
  });

  test("a block in a list loses the indent of the list", () => {
    const doc = "- item\n\n  ```py\n  if x:\n      |y()\n  ```";
    expect(code(doc)?.text).toBe("if x:\n    y()");
  });

  test("a block in a quote loses its quote marks", () => {
    const doc = "> ```\n> a|\n>  b\n> ```";
    expect(code(doc)?.text).toBe("a\n b");
  });

  test("an indented block, without its indent", () => {
    expect(code("Text\n\n    one|\n      two\n")?.text).toBe("one\n  two");
  });

  test("nothing outside code", () => {
    expect(code("Plain |text")).toBeNull();
    expect(code("**bold|**")).toBeNull();
  });

  test("the line of a block at the place, without its indent", () => {
    expect(code("```\na\n  b|\n```")?.line).toBe("b");
    expect(code("- x\n\n  ```\n  one\n    |two\n  ```")?.line).toBe("two");
    expect(code("> ```\n> |q\n> ```")?.line).toBe("q");
    expect(code("Text\n\n    one\n    tw|o\n")?.line).toBe("two");
  });

  test("no line on a fence or a blank line", () => {
    expect(code("|```\nx\n```")?.line).toBeNull();
    expect(code("```\nx\n|```")?.line).toBeNull();
    expect(code("```\nx\n|\ny\n```")?.line).toBeNull();
  });

  test("the whole lines a selection takes, two or more, by number", () => {
    expect(selectedLines("```\na\n[bc\nde]\nf\n```")).toMatchObject({
      text: "bc\nde",
      count: 2,
    });
  });

  test("one line, taken whole", () => {
    expect(selectedLines("```\n[  abc]\nd\n```")).toMatchObject({
      text: "abc",
      count: 1,
      from: 2,
      to: 2,
    });
  });

  test("none for a selection of a part of a line", () => {
    expect(selectedLines("```\n  a[b]c\nd\n```")).toBeNull();
    expect(selectedLines("```\na\nb[c\nd]e\nf\n```")).toBeNull();
    expect(selectedLines("```\n[ab\nc]d\n```")).toBeNull();
  });

  test("none without a selection, or for only blank lines", () => {
    expect(selectedLines("```\na[]\nb\n```")).toBeNull();
    expect(selectedLines("```\na\n[ ]\nb\n```")).toBeNull();
  });

  test("a selection ending at the start of a line leaves it out", () => {
    expect(selectedLines("```\n[a\nb\n]c\n```")).toMatchObject({
      text: "a\nb",
      count: 2,
    });
    expect(selectedLines("```\n[a\n]b\n```")).toMatchObject({
      text: "a",
      count: 1,
    });
    // A blank line there is taken, to be marked, but not copied.
    expect(selectedLines("```\n[a\nb\n]\nc\n```")).toMatchObject({
      text: "a\nb",
      count: 2,
      last: 3,
      to: 4,
    });
  });

  test("blank lines between the code are kept", () => {
    expect(selectedLines("```\n[a\n\nb]\n```")).toMatchObject({
      text: "a\n\nb",
      count: 3,
    });
  });

  test("less the indent the lines share, the rest of it kept", () => {
    expect(
      selectedLines("```\nfn() {\n[  if (x) {\n    y();\n  }]\n}\n```"),
    ).toEqual({
      text: "if (x) {\n  y();\n}",
      count: 3,
      first: 3,
      last: 5,
      from: 3,
      to: 5,
    });
  });

  test("without the fences or the blank lines at the ends", () => {
    expect(selectedLines("[```\n\na\nb\n```]")).toMatchObject({
      text: "a\nb",
      count: 2,
    });
    // The blank lines are marked all the same, the fences not.
    expect(selectedLines("```\nx\n[\na\nb\n\n]y\n```")).toMatchObject({
      text: "a\nb",
      first: 4,
      last: 5,
      from: 3,
      to: 6,
    });
  });

  test("in a list or a quote, without its indent and marks", () => {
    expect(selectedLines("> ```\n[> one\n> two]\n> ```")).toMatchObject({
      text: "one\ntwo",
      count: 2,
    });
    expect(selectedLines("- x\n\n  ```\n[  a\n    b]\n  ```")).toMatchObject({
      text: "a\n  b",
      count: 2,
    });
  });
});

describe("codeAt without comments", () => {
  // Loaded ahead, so the code in blocks is parsed, and its comments found.
  const named = ["JavaScript", "Python", "CSS"];
  const loaded = languages.filter((l) => named.includes(l.name));
  beforeAll(async () => {
    await Promise.all(loaded.map((l) => l.load()));
  });

  /** The code where `|` is in `doc`, the selection between `[` and `]`. */
  function bare(doc: string) {
    let text = doc;
    const marks: Record<string, number> = {};
    for (const mark of ["[", "]", "|"]) {
      const at = text.indexOf(mark);
      if (at < 0) continue;
      marks[mark] = at;
      text = text.slice(0, at) + text.slice(at + 1);
      for (const other of Object.keys(marks)) {
        if (other !== mark && marks[other]! > at) marks[other]!--;
      }
    }
    const state = EditorState.create({
      doc: text,
      extensions: [markdown({ base: markdownLanguage, codeLanguages: loaded })],
    });
    const pos = marks["|"] ?? marks["["]!;
    const selected =
      marks["["] === undefined ? null : { from: marks["["], to: marks["]"]! };
    return codeAt(state, pos, selected)?.bare ?? null;
  }

  test("the code without its comments, lines of only one gone", () => {
    expect(
      bare("```js\n// note\nconst a = 1; // one|\nconst b = 2;\n```")?.text,
    ).toBe("const a = 1;\nconst b = 2;");
    expect(bare("```python\n# x\nif a:|\n    b()  # y\n```")?.text).toBe(
      "if a:\n    b()",
    );
  });

  test("a comment over several lines goes whole", () => {
    expect(bare("```css\n/* a\n   b */\np {|}\n```")?.text).toBe("p {}");
  });

  test("the line, without the comment at its end", () => {
    expect(bare("```js\nconst a = 1; // one|\n```")?.line).toBe("const a = 1;");
    // Only a comment: nothing to copy of it.
    expect(bare("```js\n// no|te\nx;\n```")?.line).toBeNull();
  });

  test("the lines selected, without their comments", () => {
    expect(bare("```js\n[// a\nf();\n  g(); // b]\n```")?.lines).toEqual({
      text: "f();\n  g();",
      count: 2,
    });
  });

  test("none for code without comments, or not highlighted", () => {
    expect(bare("```js\nconst a = 1;|\n```")).toBeNull();
    expect(bare("```\n// not js|\n```")).toBeNull();
  });
});
