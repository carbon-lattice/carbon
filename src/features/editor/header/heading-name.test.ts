import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { wikiLink } from "@carbon-lattice/core";
import { noteNameFromHeading } from "./heading-name";
import { firstHeading } from "../outline";

function first(doc: string) {
  const state = EditorState.create({
    doc,
    extensions: [markdown({ base: markdownLanguage, extensions: [wikiLink] })],
  });
  ensureSyntaxTree(state, state.doc.length, 1000);
  const heading = firstHeading(state);
  return (
    heading && {
      text: heading.text,
      written: state.sliceDoc(heading.textFrom, heading.textTo),
    }
  );
}

describe("firstHeading", () => {
  test("of any level, its text without the marks", () => {
    expect(first("Intro\n\n## About *it* ##\n\n# Later")).toEqual({
      text: "About it",
      written: "About *it*",
    });
  });

  test("an underlined heading", () => {
    expect(first("Title\n=====\n")).toEqual({
      text: "Title",
      written: "Title",
    });
  });

  test("not in the frontmatter", () => {
    expect(first("---\ntitle: x\n---\n\n# Real")?.text).toBe("Real");
  });

  test("not in a list or a quote", () => {
    expect(first("- # In a list\n\n> # Quoted\n\n# Top")?.text).toBe("Top");
  });

  test("an empty heading", () => {
    expect(first("# \n")).toEqual({ text: "", written: "" });
  });

  test("none", () => {
    expect(first("Just text")).toBeNull();
  });
});

describe("noteNameFromHeading", () => {
  test("drops what a file name or a link cannot have", () => {
    expect(noteNameFromHeading('Plan: A/B "test" #1?')).toBe("Plan A B test 1");
  });

  test("no dots at the start or at the end", () => {
    expect(noteNameFromHeading("..hidden. ")).toBe("hidden");
  });

  test("empty when nothing is left", () => {
    expect(noteNameFromHeading(" :/ ")).toBe("");
  });
});
