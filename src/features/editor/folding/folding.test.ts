import { afterEach, describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import {
  codeFolding,
  ensureSyntaxTree,
  foldEffect,
} from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { EditorView, type DecorationSet } from "@codemirror/view";
import { noteMarkdown } from "@carbon-lattice/core";
import { calloutFolds, foldCallout } from "./callout-folds";
import { foldableAt, foldables, keyedFoldables } from "./foldable";
import { foldsPreference, rememberFolds } from "./folding";

function stateOf(doc: string, at = 0): EditorState {
  const state = EditorState.create({
    doc,
    selection: { anchor: at },
    extensions: [
      markdown({ base: markdownLanguage, extensions: noteMarkdown }),
      codeFolding(),
      calloutFolds,
    ],
  });
  ensureSyntaxTree(state, doc.length, 1000);
  return state.update({}).state;
}

/** What each part of `doc` folds away. */
const hidden = (doc: string) =>
  foldables(stateOf(doc)).map(({ from, to }) => doc.slice(from, to));

describe("foldables", () => {
  test("a heading folds up to the next one as high", () => {
    expect(hidden("# A\n\na\n\n## B\n\nb\n\n# C\n\nc\n")).toEqual([
      "\n\na\n\n## B\n\nb",
      "\n\nb",
      "\n\nc",
    ]);
  });

  test("an underlined heading keeps its line", () => {
    expect(hidden("Title\n===\n\ntext")).toEqual(["\n\ntext"]);
  });

  test("an item folds what is below its first line", () => {
    expect(hidden("- a\n  - b\n    - c\n- d")).toEqual([
      "\n  - b\n    - c",
      "\n    - c",
    ]);
  });

  test("not a heading with nothing below, nor frontmatter, nor code", () => {
    expect(hidden("text\n\n# A\n\n")).toEqual([]);
    expect(hidden("---\ntags: a\n---\n\ntext")).toEqual([]);
    expect(hidden("```\n# a\nb\n```")).toEqual([]);
    expect(hidden("> # a\n> b")).toEqual([]);
  });

  test("the innermost part at a place", () => {
    const doc = "# A\n\n- a\n  - b\n\n## B\n\nb";
    const at = (text: string) =>
      foldableAt(stateOf(doc), doc.indexOf(text))?.mark ?? null;
    expect(at("- b")).toBe(doc.indexOf("- a"));
    expect(at("## B")).toBe(doc.indexOf("## B"));
    expect(at("# A")).toBe(0);
  });

  test("the same lines are told apart by their count", () => {
    expect([...keyedFoldables(stateOf("# A\n\na\n\n# A\n\nb")).keys()]).toEqual(
      ["# A", "# A\n1"],
    );
  });
});

describe("remembered folds", () => {
  afterEach(() => foldsPreference.reset());

  test("by note, and forgotten once unfolded", () => {
    const state = stateOf("# A\n\na\n\n# B\n\nb");
    const { from, to } = foldables(state)[1]!;
    const folded = state.update({ effects: foldEffect.of({ from, to }) });
    rememberFolds(folded.state, "a.md");
    expect(foldsPreference.get()).toEqual({ "a.md": ["# B"] });
    rememberFolds(state, "a.md");
    expect(foldsPreference.get()).toEqual({});
  });
});

describe("callouts", () => {
  /** What is folded away in callouts. */
  function folded(state: EditorState): string[] {
    const found: string[] = [];
    for (const source of state.facet(EditorView.decorations)) {
      if (typeof source === "function") continue;
      (source as DecorationSet).between(0, state.doc.length, (from, to) => {
        if (to > from) found.push(state.sliceDoc(from, to));
      });
    }
    return found;
  }
  const doc = "a\n\n> [!note]- Title\n> body\n\nend";

  test("start folded with -, open with + or without a sign", () => {
    expect(folded(stateOf(doc))).toEqual(["\n> body"]);
    expect(folded(stateOf(doc.replace("]-", "]+")))).toEqual([]);
    expect(folded(stateOf(doc.replace("]-", "]")))).toEqual([]);
  });

  test("are open while the cursor is in the body, not in the title", () => {
    expect(folded(stateOf(doc, doc.indexOf("body")))).toEqual([]);
    expect(folded(stateOf(doc, doc.indexOf("Title")))).toEqual(["\n> body"]);
  });

  test("folded and opened by hand, also as the text above changes", () => {
    let state = stateOf(doc);
    state = state.update({
      effects: foldCallout.of({ at: 3, fold: false }),
    }).state;
    expect(folded(state)).toEqual([]);
    state = state.update({ changes: { from: 0, insert: "more " } }).state;
    ensureSyntaxTree(state, state.doc.length, 1000);
    state = state.update({}).state;
    expect(folded(state)).toEqual([]);
    state = state.update({
      effects: foldCallout.of({ at: 8, fold: true }),
    }).state;
    expect(folded(state)).toEqual(["\n> body"]);
  });
});
