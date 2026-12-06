import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorState } from "@codemirror/state";
import { markTasks, taskGroupAt } from "./task-group";

/** The state of `doc` without its `|`, and where the `|` was. */
function at(doc: string) {
  const pos = doc.indexOf("|");
  const state = EditorState.create({
    doc: doc.slice(0, pos) + doc.slice(pos + 1),
    extensions: [markdown({ base: markdownLanguage })],
  });
  return { state, pos };
}

/** `doc` with every task of the list at `|` ticked, or unticked. */
function marked(doc: string, done: boolean): string {
  const { state, pos } = at(doc);
  const group = taskGroupAt(state, pos);
  if (group === null) return state.doc.toString();
  const changes = markTasks(state, group.from, group.to, done);
  return state.update({ changes }).state.doc.toString();
}

const TWO_LISTS = [
  "- [ ] a|",
  "- [x] b",
  "  - [ ] nested",
  "",
  "Text",
  "",
  "- [ ] other",
].join("\n");

describe("taskGroupAt", () => {
  test("counts the tasks of the list at the place, nested ones too", () => {
    const { state, pos } = at(TWO_LISTS);
    expect(taskGroupAt(state, pos)).toMatchObject({ done: 1, open: 2 });
  });

  test("from a nested list, the whole list it is in", () => {
    const { state, pos } = at("- [ ] a\n  - [x] nest|ed\n- [ ] b");
    expect(taskGroupAt(state, pos)).toMatchObject({ done: 1, open: 2 });
  });

  test("none outside a list, nor in a list without tasks", () => {
    const outside = at("Te|xt\n\n- [ ] a");
    expect(taskGroupAt(outside.state, outside.pos)).toBeNull();
    const plain = at("- a|\n- b");
    expect(taskGroupAt(plain.state, plain.pos)).toBeNull();
  });
});

describe("markTasks", () => {
  test("ticks the tasks of that list only", () => {
    expect(marked(TWO_LISTS, true)).toBe(
      [
        "- [x] a",
        "- [x] b",
        "  - [x] nested",
        "",
        "Text",
        "",
        "- [ ] other",
      ].join("\n"),
    );
  });

  test("unticks them, [X] too", () => {
    expect(marked("1. [X] a|\n2. [x] b\n3. [ ] c", false)).toBe(
      "1. [ ] a\n2. [ ] b\n3. [ ] c",
    );
  });
});
