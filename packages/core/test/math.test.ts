import { describe, expect, test } from "bun:test";
import { findMentions } from "../src/links/mentions";
import { formatNote, markdownParser, parseNote } from "../src/index";

/** The formulas of a text, in a line or as blocks, as written, in order. */
function formulas(text: string): [string, string][] {
  const found: [string, string][] = [];
  markdownParser.parse(text).iterate({
    enter(node) {
      if (node.name === "InlineMath" || node.name === "MathBlock") {
        found.push([node.name, text.slice(node.from, node.to)]);
      }
    },
  });
  return found;
}

describe("math in a line", () => {
  test("text between $ and $", () => {
    expect(formulas("so $x^2$ and $y$.")).toEqual([
      ["InlineMath", "$x^2$"],
      ["InlineMath", "$y$"],
    ]);
  });

  test("between $$ and $$ with text beside it", () => {
    expect(formulas("so $$x^2$$ it is")).toEqual([["InlineMath", "$$x^2$$"]]);
  });

  test("not prices, nor signs on their own", () => {
    expect(formulas("from $5 to $10")).toEqual([]);
    expect(formulas("a $ b $ c")).toEqual([]);
    expect(formulas("\\$x$")).toEqual([]);
    expect(formulas("only $one")).toEqual([]);
    expect(formulas("$one\ntwo$")).toEqual([]);
  });

  test("an escaped dollar does not end it", () => {
    expect(formulas("$a \\$ b$")).toEqual([["InlineMath", "$a \\$ b$"]]);
  });

  test("not in code", () => {
    expect(formulas("`$x$`")).toEqual([]);
    expect(formulas("```\n$$\nx\n$$\n```")).toEqual([]);
  });

  test("nothing in it is Markdown", () => {
    const note = parseNote("A.md", "$a_1 * [[b]] * #c$ and *it*");
    expect(note.links).toEqual([]);
    expect(note.tags).toEqual([]);
    expect(note.plainText).toBe("a_1 * [[b]] * #c and it");
  });
});

describe("math as a block", () => {
  test("lines between $$ and $$, or one line", () => {
    expect(formulas("$$\nx\n$$")).toEqual([["MathBlock", "$$\nx\n$$"]]);
    expect(formulas("$$x$$")).toEqual([["MathBlock", "$$x$$"]]);
    expect(formulas("$$ x\n+ y $$\nafter")).toEqual([
      ["MathBlock", "$$ x\n+ y $$"],
    ]);
  });

  test("right below a paragraph", () => {
    expect(formulas("text\n$$\nx\n$$\nmore")).toEqual([
      ["MathBlock", "$$\nx\n$$"],
    ]);
  });

  test("in a quote and in a list", () => {
    expect(formulas("> $$\n> x\n> $$")).toEqual([
      ["MathBlock", "$$\n> x\n> $$"],
    ]);
    expect(formulas("- a\n\n  $$\n  x\n  $$\n- b")).toEqual([
      ["MathBlock", "$$\n  x\n  $$"],
    ]);
  });

  test("not when left open, empty, or out of its quote or item", () => {
    expect(formulas("$$\nx\n\n# Heading\n\n$$")).toEqual([]);
    expect(formulas("$$\n$$")).toEqual([]);
    expect(formulas("$$$$")).toEqual([]);
    expect(formulas("> $$\nx\n$$")).toEqual([]);
    expect(formulas("- $$\nx\n$$")).toEqual([]);
  });

  test("a line of it is no heading, list or mention", () => {
    const text = "$$\nNote\n- b\n---\n$$";
    expect(formulas(text)).toHaveLength(1);
    expect(parseNote("A.md", text).headings).toEqual([]);
    expect(findMentions(text, "Note")).toEqual([]);
  });

  test("the formatter leaves it as it is", () => {
    expect(formatNote("$$\na\n$$\n")).toEqual([]);
  });
});
