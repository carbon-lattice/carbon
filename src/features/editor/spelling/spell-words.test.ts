import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { noteMarkdown } from "@carbon-lattice/core";
import { wordsIn } from "./spell-words";

function words(doc: string): string[] {
  const state = EditorState.create({
    doc,
    extensions: [
      markdown({ base: markdownLanguage, extensions: noteMarkdown }),
    ],
  });
  ensureSyntaxTree(state, doc.length, 1000);
  const parsed = state.update({}).state;
  return wordsIn(parsed, 0, doc.length).map(({ from, to, language }) => {
    return `${language}:${doc.slice(from, to)}`;
  });
}

describe("wordsIn", () => {
  test("words of both languages, whole", () => {
    expect(words("Don't кто-то, ещё well-known")).toEqual([
      "en:Don't",
      "ru:кто-то",
      "ru:ещё",
      "en:well-known",
    ]);
  });

  test("not names, abbreviations, single letters and other alphabets", () => {
    expect(words("API iPhone CodeMirror a я file2 snake_case")).toEqual([]);
    expect(words("їжак größe приvет")).toEqual([]);
  });

  test("not code, formulas, addresses, tags and names of notes", () => {
    expect(words("`code` $tex$ #tag/sub https://foo.bar ^block")).toEqual([]);
    expect(words("```js\ncode\n```\n\n$$\ntex\n$$")).toEqual([]);
    expect(words("---\ntitle: name\n---\n\ntext")).toEqual(["en:text"]);
    expect(words("<b>bold</b> &amp; [^one]")).toEqual(["en:bold"]);
  });

  test("the text of links, not where they go", () => {
    expect(words("[[Note#Head|alias]] [label](http://foo.bar)")).toEqual([
      "en:alias",
      "en:label",
    ]);
  });

  test("the title of a callout, not its type", () => {
    expect(words("> [!warning]- Title\n> body")).toEqual([
      "en:Title",
      "en:body",
    ]);
  });

  test("marked text, but not a word with a mark inside", () => {
    expect(words("**bold** ==light== при**вет**")).toEqual([
      "en:bold",
      "en:light",
    ]);
  });
});
