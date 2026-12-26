import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { indentUnit, syntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { changeListKind, listGroupAt, type ListKind } from "./list-kind";

function stateOf(doc: string) {
  return EditorState.create({
    doc,
    extensions: [markdown({ base: markdownLanguage }), indentUnit.of("    ")],
  });
}

/** `lines` with the list at the first "|" made of `kind`. */
function change(kind: ListKind, ...lines: string[]): string[] {
  const doc = lines.join("\n");
  const pos = Math.max(0, doc.indexOf("|"));
  const state = stateOf(doc.replace("|", ""));
  const changes = changeListKind(state, pos, kind);
  return state.update({ changes }).state.doc.toString().split("\n");
}

/** The blocks of `lines` as the grammar nests them, without their kinds. */
function nesting(lines: string[]): string {
  let out = "";
  syntaxTree(stateOf(lines.join("\n"))).iterate({
    enter: ({ name }) => {
      if (/List$|ListItem|Paragraph|Code$|Blockquote/.test(name)) {
        out += `(${name.replace(/^(Bullet|Ordered)/, "")}`;
      }
    },
    leave: ({ name }) => {
      if (/List$|ListItem|Paragraph|Code$|Blockquote/.test(name)) out += ")";
    },
  });
  return out;
}

describe("changeListKind", () => {
  test("bullets to numbers and back", () => {
    expect(change("ordered", "- a|", "* b", "- c")).toEqual([
      "1. a",
      "* b",
      "- c",
    ]);
    expect(change("ordered", "- a|", "- b", "- c")).toEqual([
      "1. a",
      "2. b",
      "3. c",
    ]);
    expect(change("bullet", "3. a|", "4. b")).toEqual(["- a", "- b"]);
    expect(change("bullet", "1) a|", "2) b")).toEqual(["- a", "- b"]);
  });

  test("that list only, not another of the note", () => {
    expect(change("ordered", "- a|", "", "Text", "", "- b")).toEqual([
      "1. a",
      "",
      "Text",
      "",
      "- b",
    ]);
  });

  test("the nested lists too, each counted from 1", () => {
    expect(
      change("ordered", "- a", "    - b|", "    - c", "- d", "    - e"),
    ).toEqual(["1. a", "    1. b", "    2. c", "2. d", "    1. e"]);
  });

  test("a nested list of that kind already keeps its numbers", () => {
    expect(change("ordered", "- a|", "    5. b", "    6. c")).toEqual([
      "1. a",
      "    5. b",
      "    6. c",
    ]);
  });

  test("the boxes of tasks stay", () => {
    expect(change("ordered", "- [ ] a|", "- [x] b")).toEqual([
      "1. [ ] a",
      "2. [x] b",
    ]);
    expect(change("bullet", "1. [ ] a|", "2. [x] b")).toEqual([
      "- [ ] a",
      "- [x] b",
    ]);
  });

  test("what is under an item moves with its text, and back", () => {
    const bullets = ["- a|", "  - b", "    - c", "", "  more", "- d"];
    const plain = bullets.map((line) => line.replace("|", ""));
    const numbers = ["1. a", "   1. b", "      1. c", "", "   more", "2. d"];
    expect(change("ordered", ...bullets)).toEqual(numbers);
    expect(change("bullet", ...numbers)).toEqual(plain);
  });

  test("from the tenth item on, the indent of the editor is enough", () => {
    const items = Array.from({ length: 10 }, (_, i) => `- ${i}`);
    const changed = change("ordered", ...items, "    - nested");
    expect(changed.slice(9)).toEqual(["10. 9", "    1. nested"]);
  });

  test("in a quote", () => {
    expect(change("ordered", "> - a|", ">   - b", "> - c")).toEqual([
      "> 1. a",
      ">    1. b",
      "> 2. c",
    ]);
  });

  test("a tab is an indent of four", () => {
    expect(change("ordered", "- a|", "\t- b")).toEqual(["1. a", "\t1. b"]);
  });

  test("a line that only runs on stays where it is", () => {
    expect(change("ordered", "- a|", "runs on", "- b")).toEqual([
      "1. a",
      "runs on",
      "2. b",
    ]);
  });

  test("the nesting of the blocks stays the same", () => {
    const long = Array.from({ length: 99 }, (_, i) => `- ${i}`);
    const samples = [
      ["- a", "  - b", "    - c", "  - d", "- e"],
      ["- a", "", "  text", "", "  ```", "  code", "    more", "  ```"],
      ["- a", "", "      indented code", "- b"],
      ["- a", "  > quote", "  > - in it", "  >   - deep", "- b"],
      ["- a", "\t- b", "\t\t- c", "", "\ttext"],
      [...long, "- a", "  - b", "    - c", "- d"],
      [...long, "- a", "    - b", "        - c", "- d"],
    ];
    for (const sample of samples) {
      const numbers = change("ordered", ...sample);
      expect(numbers).not.toEqual(sample);
      expect(nesting(numbers)).toBe(nesting(sample));
      expect(nesting(change("bullet", ...numbers))).toBe(nesting(sample));
    }
  });

  test("nothing outside a list", () => {
    expect(change("ordered", "te|xt")).toEqual(["text"]);
  });
});

describe("listGroupAt", () => {
  test("tells the kinds in the list, nested ones too", () => {
    const at = (doc: string) => listGroupAt(stateOf(doc), 0);
    expect(at("- a\n- b")?.has).toEqual({ bullet: true, ordered: false });
    expect(at("- a\n    1. b")?.has).toEqual({ bullet: true, ordered: true });
    expect(at("text")).toBeNull();
  });
});
