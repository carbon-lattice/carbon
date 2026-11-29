import { describe, expect, test } from "bun:test";
import { markdownParser, parseNote } from "../src/index";

/** The comments of a text, inline or block, as written, in order. */
function comments(text: string): [string, string][] {
  const found: [string, string][] = [];
  markdownParser.parse(text).iterate({
    enter(node) {
      if (node.name === "NoteComment" || node.name === "NoteCommentBlock") {
        found.push([node.name, text.slice(node.from, node.to)]);
      }
    },
  });
  return found;
}

describe("noteComment", () => {
  test("inside a line", () => {
    expect(comments("a %%remark%% b")).toEqual([["NoteComment", "%%remark%%"]]);
    expect(comments("a %%one%% b %%two%%")).toEqual([
      ["NoteComment", "%%one%%"],
      ["NoteComment", "%%two%%"],
    ]);
  });

  test("across the lines of a paragraph", () => {
    expect(comments("a %%one\ntwo%% b")).toEqual([
      ["NoteComment", "%%one\ntwo%%"],
    ]);
  });

  test("marks both ends", () => {
    const text = "%%x%% y";
    const marks: string[] = [];
    markdownParser.parse(text).iterate({
      enter(node) {
        if (node.name === "NoteCommentMark") marks.push(`${node.from}`);
      },
    });
    expect(marks).toEqual(["0", "3"]);
  });

  test("a block, blank lines and all", () => {
    const text = "before\n\n%%\nhidden\n\n# not a heading\n%%\n\nafter";
    expect(comments(text)).toEqual([
      ["NoteCommentBlock", "%%\nhidden\n\n# not a heading\n%%"],
    ]);
  });

  test("a block right below a paragraph ends it", () => {
    expect(comments("Text\n%%\nhidden\n%%\nMore")).toEqual([
      ["NoteCommentBlock", "%%\nhidden\n%%"],
    ]);
    // A comment in a line, at its start, stays in the paragraph.
    expect(comments("Text\n%%a%% more")).toEqual([["NoteComment", "%%a%%"]]);
  });

  test("a block on one line, or closed at the end of a line", () => {
    expect(comments("%% alone %%\n")).toEqual([
      ["NoteCommentBlock", "%% alone %%"],
    ]);
    expect(comments("%%start\nend%%\n")).toEqual([
      ["NoteCommentBlock", "%%start\nend%%"],
    ]);
  });

  test("not closed: text", () => {
    expect(comments("%% open\n\nmore")).toEqual([]);
    expect(comments("a %% b")).toEqual([]);
  });

  test("text after the closing mark: inline, in a paragraph", () => {
    expect(comments("%%a%% text")).toEqual([["NoteComment", "%%a%%"]]);
  });

  test("not inside code", () => {
    expect(comments("`%%a%%`")).toEqual([]);
    expect(comments("```\n%%\na\n%%\n```")).toEqual([]);
  });
});

describe("parseNote leaves comments out", () => {
  test("links, tags, headings and text", () => {
    const note = parseNote(
      "n.md",
      "seen %%[[Hidden]] #secret words%% [[Shown]] #open\n\n%%\n# Gone\n[[Block]] #blocktag\n%%\n",
    );
    expect(note.links.map((link) => link.target)).toEqual(["Shown"]);
    expect(note.tags).toEqual(["open"]);
    expect(note.headings).toEqual([]);
    expect(note.plainText).not.toContain("words");
    expect(note.plainText).not.toContain("Gone");
    expect(note.plainText).toContain("seen");
  });
});
