import { describe, expect, test } from "bun:test";
import { markdownParser, parseNote } from "../src/index";

/** The highlights of a text, as written, in order. */
function highlights(text: string): string[] {
  const found: string[] = [];
  markdownParser.parse(text).iterate({
    enter(node) {
      if (node.name === "Highlight") found.push(text.slice(node.from, node.to));
    },
  });
  return found;
}

describe("highlightMark", () => {
  test("text between == and ==", () => {
    expect(highlights("a ==marked== b")).toEqual(["==marked=="]);
    expect(highlights("==one== and ==two words==")).toEqual([
      "==one==",
      "==two words==",
    ]);
  });

  test("with other marks inside and around", () => {
    expect(highlights("==**bold** text==")).toEqual(["==**bold** text=="]);
    expect(highlights("**==in bold==**")).toEqual(["==in bold=="]);
  });

  test("not with spaces inside the marks, nor three, nor unclosed", () => {
    expect(highlights("a == b == c")).toEqual([]);
    expect(highlights("a ===b=== c")).toEqual([]);
    expect(highlights("a ==open")).toEqual([]);
    expect(highlights("x == y")).toEqual([]);
  });

  test("not in code", () => {
    expect(highlights("`==code==`")).toEqual([]);
    expect(highlights("```\n==code==\n```")).toEqual([]);
  });

  test("its marks are not in the text of a heading", () => {
    expect(parseNote("A.md", "# Some ==marked== words").headings[0].text).toBe(
      "Some marked words",
    );
  });
});
