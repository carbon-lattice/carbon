import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView, type DecorationSet } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { noteMarkdown } from "@carbon-lattice/core";
import { decorateInlineMath, mathPreview } from "./live-preview-math";
import { mathOf } from "./math-render";

function stateOf(doc: string, at = 0, readOnly = false): EditorState {
  const state = EditorState.create({
    doc,
    selection: EditorSelection.cursor(at),
    extensions: [
      markdown({ base: markdownLanguage, extensions: noteMarkdown }),
      EditorState.readOnly.of(readOnly),
      mathPreview,
    ],
  });
  ensureSyntaxTree(state, state.doc.length, 1000);
  // Read again once the tree is whole: the field finds blocks in it.
  return state.update({}).state;
}

/** What the field draws: `replace`, `under` a TeX being edited, `line`. */
function blocks(state: EditorState): [string, number, number][] {
  const found: [string, number, number][] = [];
  for (const source of state.facet(EditorView.decorations)) {
    if (typeof source === "function") continue;
    (source as DecorationSet).between(0, state.doc.length, (from, to, deco) => {
      const spec = deco.spec as { class?: string };
      const kind =
        spec.class !== undefined ? "line" : from === to ? "under" : "replace";
      found.push([kind, from, to]);
    });
  }
  return found;
}

function formulasOf(state: EditorState) {
  const found: SyntaxNode[] = [];
  syntaxTree(state).iterate({
    enter({ name, node }) {
      if (name === "MathBlock" || name === "InlineMath") found.push(node);
    },
  });
  return found.map((node) => mathOf(state, node));
}

describe("blocks of formulas", () => {
  const doc = "Text\n\n$$\nx\n$$\n\nend";

  test("are drawn in place of their lines", () => {
    expect(blocks(stateOf(doc))).toEqual([["replace", 6, 13]]);
  });

  test("show their TeX with the cursor in, the formula under it", () => {
    expect(blocks(stateOf(doc, 9))).toEqual([["under", 13, 13]]);
  });

  test("stay drawn in reading mode", () => {
    expect(blocks(stateOf(doc, 9, true))).toEqual([["replace", 6, 13]]);
  });

  test("close the box of a callout they end", () => {
    const callout = "a\n\n> [!note]\n> $$\n> x\n> $$";
    expect(blocks(stateOf(callout)).map(([kind]) => kind)).toEqual([
      "line",
      "replace",
    ]);
  });

  test("are found once the closing mark is typed", () => {
    const open = "a\n\n$$\nx\n\n" + "More text here.\n\n".repeat(30);
    let state = stateOf(open);
    expect(blocks(state)).toEqual([]);
    state = state.update({ changes: { from: 7, insert: "\n$$" } }).state;
    ensureSyntaxTree(state, state.doc.length, 1000);
    expect(blocks(state.update({}).state)).toEqual([["replace", 3, 10]]);
  });
});

test("formulas in a line are drawn but for the one being edited", () => {
  const state = stateOf("a $x$ and $y$ | `$z$`");
  const drawn: [number, number][] = [];
  decorateInlineMath(
    state,
    [{ from: 0, to: state.doc.length }],
    (from) => from === 2,
  ).between(0, state.doc.length, (from, to) => {
    drawn.push([from, to]);
  });
  expect(drawn).toEqual([[10, 13]]);
});

test("the TeX is read without the marks and those of a quote", () => {
  expect(formulasOf(stateOf("$ $ $a$ $$b$$ c"))).toEqual([
    { tex: "a", display: false },
    { tex: "b", display: true },
  ]);
  expect(formulasOf(stateOf("> $$\n> a > b\n> $$"))).toEqual([
    { tex: "a > b", display: true },
  ]);
});
