import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { noteMarkdown } from "@carbon-lattice/core";
import { diagramOf, loadsFromWeb } from "./diagram-source";

/** The diagrams of a note, in order. */
function diagrams(doc: string): string[] {
  const state = EditorState.create({
    doc,
    extensions: [
      markdown({ base: markdownLanguage, extensions: noteMarkdown }),
    ],
  });
  const found: string[] = [];
  ensureSyntaxTree(state, doc.length, 1000)!.iterate({
    enter({ node }) {
      const text = diagramOf(state, node);
      if (text !== null) found.push(text);
    },
  });
  return found;
}

describe("diagramOf", () => {
  test("reads a block of mermaid, without its fences", () => {
    expect(diagrams("```mermaid\ngraph LR\n  A --> B\n```")).toEqual([
      "graph LR\n  A --> B",
    ]);
    expect(diagrams("~~~Mermaid\ngraph LR\n~~~")).toEqual(["graph LR"]);
  });

  test("in a list and in a quote, without what those add", () => {
    expect(diagrams("- a\n\n  ```mermaid\n  graph LR\n    A\n  ```")).toEqual([
      "graph LR\n  A",
    ]);
    expect(diagrams("> ```mermaid\n> graph LR\n> ```")).toEqual(["graph LR"]);
  });

  test("not other code, nor a block empty or still open", () => {
    expect(diagrams("```ts\nlet a;\n```")).toEqual([]);
    expect(diagrams("```\ngraph LR\n```")).toEqual([]);
    expect(diagrams("```mermaid\n\n```")).toEqual([]);
    expect(diagrams("```mermaid\ngraph LR")).toEqual([]);
  });
});

describe("loadsFromWeb", () => {
  test("pictures and addresses in styles", () => {
    expect(loadsFromWeb('A@{ img: "https://a.b/c.png" }')).toBe(true);
    expect(loadsFromWeb('A@{ "i\\x6dg": "https://a.b/c.png" }')).toBe(true);
    expect(loadsFromWeb("classDef a fill:url(https://a.b)")).toBe(true);
    expect(loadsFromWeb('A["<img src=x>"]')).toBe(true);
  });

  test("not a link, nor plain text", () => {
    expect(loadsFromWeb('graph LR\nA --> B\nclick A "https://a.b"')).toBe(
      false,
    );
    expect(loadsFromWeb('pie\n  "img" : 3')).toBe(false);
  });
});
