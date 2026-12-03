import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorSelection, EditorState } from "@codemirror/state";
import { EditorView, type DecorationSet } from "@codemirror/view";
import { wikiLink } from "@carbon-lattice/core";
import { linkHost, type LinkHost } from "../links/link-completion";
import { embedPreview } from "./live-preview-embed";

/**
 * How the embeds of `doc` are drawn, the cursor at `at` (none without):
 * `block` for a whole line replaced, `bar` for the line kept as the bar of
 * its box, `under` for the note drawn below it.
 */
function drawn(doc: string, at?: number) {
  const state = EditorState.create({
    doc,
    selection: at === undefined ? undefined : EditorSelection.cursor(at),
    extensions: [
      markdown({ base: markdownLanguage, extensions: [wikiLink] }),
      linkHost.of({} as LinkHost),
      embedPreview,
    ],
  });
  ensureSyntaxTree(state, state.doc.length, 1000);
  // Read again once the tree is whole: the field finds embeds in it.
  const ready = state.update({}).state;
  const marks: [string, number, number][] = [];
  for (const source of ready.facet(EditorView.decorations)) {
    if (typeof source === "function") continue;
    (source as DecorationSet).between(0, ready.doc.length, (from, to, deco) => {
      const spec = deco.spec as {
        block?: boolean;
        class?: string;
        widget?: unknown;
      };
      if (spec.class === "cm-embed-bar") marks.push(["bar", from, to]);
      else if (spec.block === true && from === to)
        marks.push(["under", from, to]);
      else if (spec.block === true) marks.push(["block", from, to]);
    });
  }
  return marks;
}

describe("embeds alone on their line", () => {
  const doc = "Before\n![[Note#Part]]\nAfter";

  test("are a block in place of the line", () => {
    expect(drawn(doc, 0)).toEqual([["block", 7, 21]]);
  });

  test("keep the line as the bar of the box while the cursor is on it", () => {
    expect(drawn(doc, 10)).toEqual([
      ["bar", 7, 7],
      ["under", 21, 21],
    ]);
  });

  test("with text beside them are drawn in the line", () => {
    expect(drawn("See ![[Note]] here", 0)).toEqual([]);
  });
});
