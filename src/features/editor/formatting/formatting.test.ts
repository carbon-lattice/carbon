import { footnote, highlightMark, noteComment } from "@carbon-lattice/core";
import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorSelection, EditorState } from "@codemirror/state";
import {
  clearFormatting,
  toggleBold,
  toggleInlineCode,
  toggleItalic,
  toggleHighlight,
  toggleStrikethrough,
  toggleSubscript,
  toggleSuperscript,
} from "./inline-marks";
import {
  headingLevel,
  setHeading,
  toggleBulletList,
  toggleCodeBlock,
  toggleOrderedList,
  toggleQuote,
  toggleTaskList,
} from "./block-format";
import { insertFootnote, insertLink, insertWikiLink } from "./insert-links";
import { toggleComment } from "./comments";
import { type FormatCommand } from "./formatting";

/**
 * Runs `command` on `doc`, where "|" is the cursor or "[" and "]" mark a
 * selection, and gives the text after it with the selection marked so.
 */
function run(command: FormatCommand, doc: string): string {
  const open = doc.indexOf("[");
  const cursor = doc.indexOf("|");
  let text: string;
  let selection: EditorSelection;
  if (cursor !== -1) {
    text = doc.slice(0, cursor) + doc.slice(cursor + 1);
    selection = EditorSelection.single(cursor);
  } else {
    const close = doc.indexOf("]", open);
    text =
      doc.slice(0, open) + doc.slice(open + 1, close) + doc.slice(close + 1);
    selection = EditorSelection.single(open, close - 1);
  }
  let state = EditorState.create({
    doc: text,
    selection,
    extensions: [
      markdown({
        base: markdownLanguage,
        extensions: [highlightMark, noteComment, footnote],
      }),
    ],
  });
  const spec = command(state);
  if (spec === null) return "null";
  state = state.update(spec).state;
  const { from, to } = state.selection.main;
  const out = state.doc.toString();
  return from === to
    ? out.slice(0, from) + "|" + out.slice(from)
    : out.slice(0, from) + "[" + out.slice(from, to) + "]" + out.slice(to);
}

/** Runs `command` on all of `doc` selected, and gives the text after it. */
function all(command: FormatCommand, doc: string): string {
  const state = EditorState.create({
    doc,
    selection: EditorSelection.single(0, doc.length),
    extensions: [
      markdown({
        base: markdownLanguage,
        extensions: [highlightMark, noteComment, footnote],
      }),
    ],
  });
  const spec = command(state);
  return spec === null ? "null" : state.update(spec).state.doc.toString();
}

describe("inline marks", () => {
  test("wrap the selection, and take the mark off again", () => {
    expect(run(toggleBold, "a [word] b")).toBe("a **[word]** b");
    expect(run(toggleBold, "a **[word]** b")).toBe("a [word] b");
    expect(run(toggleItalic, "[x]")).toBe("*[x]*");
    expect(run(toggleStrikethrough, "[x]")).toBe("~~[x]~~");
    expect(run(toggleHighlight, "[x]")).toBe("==[x]==");
    expect(run(toggleHighlight, "==[x]==")).toBe("[x]");
    expect(run(toggleInlineCode, "[x]")).toBe("`[x]`");
  });

  test("put a pair of marks at the cursor between words", () => {
    expect(run(toggleBold, "a | b")).toBe("a **|** b");
    expect(run(toggleInlineCode, "a |")).toBe("a `|`");
  });

  test("wrap the word the cursor is in", () => {
    expect(run(toggleBold, "a wo|rd b")).toBe("a **wo|rd** b");
    expect(run(toggleItalic, "сло|во")).toBe("*сло|во*");
  });

  test("put a word to type over on an empty line", () => {
    // Not "~~~~" or "****": a code fence and a rule, alone on a line.
    expect(run(toggleStrikethrough, "|")).toBe("~~[text]~~");
    expect(run(toggleBold, "- |")).toBe("- **[text]**");
  });

  test("come off with the cursor anywhere in the marked text", () => {
    expect(run(toggleBold, "a **wo|rd** b")).toBe("a wo|rd b");
    expect(run(toggleItalic, "*wo|rd*")).toBe("wo|rd");
    expect(run(toggleStrikethrough, "~~a|~~")).toBe("a|");
    expect(run(toggleHighlight, "==wo|rd==")).toBe("wo|rd");
    expect(run(toggleInlineCode, "`co|de`")).toBe("co|de");
  });
});

describe("insertLink", () => {
  test("puts the cursor where the address goes, or the text", () => {
    expect(run(insertLink, "see [docs] now")).toBe("see [docs](|) now");
    expect(run(insertLink, "a |")).toBe("a [|]()");
  });
});

describe("insertWikiLink", () => {
  test("puts the selection in brackets, or the cursor between them", () => {
    expect(run(insertWikiLink, "see [docs] now")).toBe("see [[docs]]| now");
    expect(run(insertWikiLink, "a |")).toBe("a [[|]]");
  });
});

describe("toggleComment", () => {
  test("at a cursor, the whole line, the marks against its text", () => {
    expect(run(toggleComment, "some te|xt")).toBe("%%some te|xt%%");
    expect(run(toggleComment, "  indented  |")).toBe("  %%indented|%%  ");
    expect(run(toggleComment, "a\n|\nb")).toBe("a\n%%|%%\nb");
  });

  test("text on a line, without the spaces at its edges", () => {
    expect(run(toggleComment, "a [word] b")).toBe("a %%[word]%% b");
    expect(run(toggleComment, "a[ word ]b")).toBe("a %%[word]%% b");
  });

  test("lines go in a block, the marks alone on their lines, against them", () => {
    expect(run(toggleComment, "[one\ntwo]")).toBe("%%\n[one\ntwo]\n%%");
    expect(run(toggleComment, "[\none\ntwo\n\n]")).toBe(
      "\n%%\n[one\ntwo]\n%%\n\n",
    );
    // Up to the start of the next line: that line stays out.
    expect(run(toggleComment, "[one\ntwo\n]three")).toBe(
      "%%\n[one\ntwo]\n%%\nthree",
    );
  });

  test("in a comment, takes it off", () => {
    expect(run(toggleComment, "a %%wo|rd%% b")).toBe("a wo|rd b");
    expect(run(toggleComment, "%%\non|e\ntwo\n%%\n")).toBe("on|e\ntwo\n");
  });
});

describe("lists", () => {
  test("make each selected line an item, and take it off again", () => {
    expect(run(toggleBulletList, "[a\nb]")).toBe("- [a\n- b]");
    expect(run(toggleBulletList, "- [a\n- b]")).toBe("[a\nb]");
  });

  test("number from 1, and keep the indent", () => {
    expect(run(toggleOrderedList, "[a\n  b]")).toBe("1. [a\n  2. b]");
  });

  test("change the kind of a list in place", () => {
    expect(run(toggleTaskList, "- a|")).toBe("- [ ] a|");
    expect(run(toggleBulletList, "- [ ] a|")).toBe("- a|");
    expect(run(toggleOrderedList, "- a|")).toBe("1. a|");
  });

  test("start an item on an empty line", () => {
    expect(run(toggleTaskList, "a\n|")).toBe("a\n- [ ] |");
    expect(run(toggleBulletList, "|")).toBe("- |");
    expect(run(toggleOrderedList, "  |")).toBe("  1. |");
  });

  test("leave blank lines out", () => {
    expect(run(toggleBulletList, "[a\n\nb]")).toBe("- [a\n\n- b]");
  });
});

describe("toggleQuote", () => {
  test("quotes each line, and takes the quote off again", () => {
    expect(run(toggleQuote, "[a\nb]")).toBe("> [a\n> b]");
    expect(run(toggleQuote, "> [a\n> b]")).toBe("[a\nb]");
  });
});

describe("toggleCodeBlock", () => {
  test("puts fences around the selected lines", () => {
    expect(run(toggleCodeBlock, "[a\nb]")).toBe("```\n[a\nb]\n```");
  });

  test("makes an empty block on an empty line", () => {
    expect(run(toggleCodeBlock, "|")).toBe("```\n|\n```");
  });

  test("takes the fences off inside a block", () => {
    expect(run(toggleCodeBlock, "```js\nco|de\n```")).toBe("co|de");
  });
});

test("does nothing in a note that cannot be edited", () => {
  const state = EditorState.create({
    doc: "x",
    extensions: [EditorState.readOnly.of(true)],
  });
  expect(toggleBold(state)).toBeNull();
});

describe("clearFormatting", () => {
  test("takes inline marks off the selection", () => {
    expect(run(clearFormatting, "[a **b** *c* ~~d~~ `e`]")).toBe("[a b c d e]");
    expect(run(clearFormatting, "[a ==b==]")).toBe("[a b]");
  });

  test("takes the marks around the cursor off", () => {
    expect(run(clearFormatting, "x **bo|ld** y")).toBe("x bo|ld y");
  });

  test("takes headings, list marks and quotes off the lines", () => {
    expect(all(clearFormatting, "## Title\n- item\n- [ ] task\n> quote")).toBe(
      "Title\nitem\ntask\nquote",
    );
    expect(run(clearFormatting, "  1. **a|**")).toBe("  a|");
  });

  test("keeps links", () => {
    expect(all(clearFormatting, "see [x](y) **z**")).toBe("see [x](y) z");
  });
});

describe("headings of a chosen level", () => {
  test("a line gets the level, in place of the one it had", () => {
    expect(run(setHeading(2), "Ti|tle")).toBe("## Ti|tle");
    expect(run(setHeading(4), "# Ti|tle")).toBe("#### Ti|tle");
    expect(run(setHeading(1), "- [x] Ta|sk")).toBe("- [x] # Ta|sk");
  });

  test("level 0 makes it plain text", () => {
    expect(run(setHeading(0), "### Ti|tle")).toBe("Ti|tle");
    expect(run(setHeading(0), "Ti|tle")).toBe("Ti|tle");
  });

  test("the level of the line of the cursor", () => {
    const state = (doc: string) =>
      EditorState.create({ doc, selection: EditorSelection.single(3) });
    expect(headingLevel(state("## Title"))).toBe(2);
    expect(headingLevel(state("Title"))).toBe(0);
  });
});

describe("small text below and above the line", () => {
  test("around the selection, the word, or empty at the cursor", () => {
    expect(run(toggleSubscript, "H[2]O")).toBe("H<sub>[2]</sub>O");
    expect(run(toggleSuperscript, "x squ|ared")).toBe("x <sup>squ|ared</sup>");
    expect(run(toggleSuperscript, "x^ |")).toBe("x^ <sup>|</sup>");
  });

  test("inside the tags, or with them selected, they come off", () => {
    expect(run(toggleSubscript, "H<sub>|2</sub>O")).toBe("H|2O");
    expect(run(toggleSubscript, "H[<sub>2</sub>]O")).toBe("H[2]O");
    // After the tags, not in them: new ones, at the edge of the word.
    expect(run(toggleSuperscript, "<sup>a</sup> b|")).toBe(
      "<sup>a</sup> b<sup>|</sup>",
    );
  });
});

describe("insertFootnote", () => {
  test("a reference at the cursor, its definition at the end", () => {
    expect(run(insertFootnote, "Some| text.")).toBe(
      "Some[^1] text.\n\n[^1]: |",
    );
    expect(run(insertFootnote, "Text.|")).toBe("Text.[^1]\n\n[^1]: |");
    expect(run(insertFootnote, "|")).toBe("[^1]\n\n[^1]: |");
  });

  test("numbered after the greatest number in the note", () => {
    expect(run(insertFootnote, "a[^2] b[^x]|\n\n[^2]: Two\n[^x]: X\n")).toBe(
      "a[^2] b[^x][^3]\n\n[^2]: Two\n[^x]: X\n[^3]: |\n",
    );
  });

  test("after a blank line below other text", () => {
    expect(run(insertFootnote, "a|\n\n# End\n\n")).toBe(
      "a[^1]\n\n# End\n\n[^1]: |\n\n",
    );
  });

  test("after the selection", () => {
    expect(run(insertFootnote, "a [word] b")).toBe("a word[^1] b\n\n[^1]: |");
  });
});
