import { describe, expect, test } from "bun:test";
import { highlightYamlLine } from "./yaml-highlight";

/** The pieces of a line as [text, token] pairs. */
function pieces(line: string): [string, string][] {
  return highlightYamlLine(line).map((span) => [
    line.slice(span.from, span.to),
    span.token,
  ]);
}

describe("highlightYamlLine", () => {
  test("fences", () => {
    expect(pieces("---")).toEqual([["---", "fence"]]);
    expect(pieces("...")).toEqual([["...", "fence"]]);
  });

  test("a key, its colon and a plain value", () => {
    expect(pieces("title: 21 урок")).toEqual([
      ["title", "key"],
      [":", "punct"],
    ]);
  });

  test("numbers, dates, booleans and null", () => {
    expect(pieces("n: 42")).toEqual([
      ["n", "key"],
      [":", "punct"],
      ["42", "atom"],
    ]);
    expect(pieces("published: 2026-01-16")[2]).toEqual(["2026-01-16", "atom"]);
    expect(pieces("done: true")[2]).toEqual(["true", "atom"]);
    expect(pieces("x: null")[2]).toEqual(["null", "atom"]);
  });

  test("quoted strings, wiki links in them and out", () => {
    expect(pieces('author: "[[Дмитрий Брайт]]"')).toEqual([
      ["author", "key"],
      [":", "punct"],
      ['"', "string"],
      ["[[Дмитрий Брайт]]", "link"],
      ['"', "string"],
    ]);
    expect(pieces("source: 'a # b'")[2]).toEqual(["'a # b'", "string"]);
    expect(pieces("up: [[Note]]")[2]).toEqual(["[[Note]]", "link"]);
  });

  test("lists, in brackets and with dashes", () => {
    expect(pieces("tags: [a, 2]")).toEqual([
      ["tags", "key"],
      [":", "punct"],
      ["[", "punct"],
      [",", "punct"],
      ["2", "atom"],
      ["]", "punct"],
    ]);
    expect(pieces("  - clippings")).toEqual([["-", "punct"]]);
    expect(pieces('  - "[[A]]"')).toEqual([
      ["-", "punct"],
      ['"', "string"],
      ["[[A]]", "link"],
      ['"', "string"],
    ]);
  });

  test("comments, not a # inside a word or quotes", () => {
    expect(pieces("# Read by the blog")).toEqual([
      ["# Read by the blog", "comment"],
    ]);
    expect(pieces("a: 1 # one")).toEqual([
      ["a", "key"],
      [":", "punct"],
      ["1", "atom"],
      ["# one", "comment"],
    ]);
    expect(pieces("url: https://x.ru/a#b")).toEqual([
      ["url", "key"],
      [":", "punct"],
    ]);
  });

  test("a block scalar mark", () => {
    expect(pieces("description: >-")[2]).toEqual([">-", "punct"]);
  });
});
