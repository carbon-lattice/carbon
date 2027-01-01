import { expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { noteMarkdown } from "@carbon/core";
import { listIndents } from "./list-hanging-indent";

function columnsIn(doc: string): number[] {
  const state = EditorState.create({
    doc,
    extensions: [
      markdown({ base: markdownLanguage, extensions: noteMarkdown }),
    ],
  });
  ensureSyntaxTree(state, doc.length, 1000);
  const parsed = state.update({}).state;
  return listIndents(parsed, 0, doc.length).map(({ columns }) => columns);
}

test("a tab is as wide as the spaces up to its stop", () => {
  expect(columnsIn("- a\n\t- b\n\t\t- c")).toEqual([4, 8]);
  expect(columnsIn("- a\n    - b\n        - c")).toEqual([4, 8]);
  expect(columnsIn("- a\n  \t- [ ] b")).toEqual([4]);
  expect(columnsIn("1. a\n   - b")).toEqual([3]);
});

test("only before the mark of a list", () => {
  expect(columnsIn("- a\n- b")).toEqual([]);
  expect(columnsIn("> - a\n>     - b")).toEqual([]);
  expect(columnsIn("```yaml\na:\n    - b\n```")).toEqual([]);
});
