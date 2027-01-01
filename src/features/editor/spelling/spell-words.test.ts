import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { noteMarkdown } from "@carbon/core";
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
  return wordsIn(parsed, 0, doc.length).map(({ from, to, languages }) => {
    return `${languages.join("/")}:${doc.slice(from, to)}`;
  });
}

describe("wordsIn", () => {
  test("words of each alphabet, whole", () => {
    expect(words("Don't кто-то, ещё well-known")).toEqual([
      "en/pl:Don't",
      "ru:кто-то",
      "ru:ещё",
      "en/pl:well-known",
    ]);
  });

  test("words with Polish letters are Polish alone", () => {
    expect(words("ciąża Łódź tygodnia")).toEqual([
      "pl:ciąża",
      "pl:Łódź",
      "en/pl:tygodnia",
    ]);
  });

  test("not names, abbreviations, single letters and other alphabets", () => {
    expect(words("API iPhone CodeMirror a я file2 snake_case")).toEqual([]);
    expect(words("їжак größe приvет")).toEqual([]);
  });

  test("not code, formulas, addresses, tags and names of notes", () => {
    expect(words("`code` $tex$ #tag/sub https://foo.bar ^block")).toEqual([]);
    expect(words("```js\ncode\n```\n\n$$\ntex\n$$")).toEqual([]);
    expect(words("---\ntitle: name\n---\n\ntext")).toEqual(["en/pl:text"]);
    expect(words("<b>bold</b> &amp; [^one]")).toEqual(["en/pl:bold"]);
  });

  test("the text of links, not where they go", () => {
    expect(words("[[Note#Head|alias]] [label](http://foo.bar)")).toEqual([
      "en/pl:alias",
      "en/pl:label",
    ]);
  });

  test("the title of a callout, not its type", () => {
    expect(words("> [!warning]- Title\n> body")).toEqual([
      "en/pl:Title",
      "en/pl:body",
    ]);
  });

  test("marked text, but not a word with a mark inside", () => {
    expect(words("**bold** ==light== при**вет**")).toEqual([
      "en/pl:bold",
      "en/pl:light",
    ]);
  });
});
