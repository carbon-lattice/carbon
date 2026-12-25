import { describe, expect, test } from "bun:test";
import { EditorState } from "@codemirror/state";
import { multiCursor, selectAllOccurrences } from "./multi-cursor";

function selected(doc: string, anchor: number, head = anchor): string[] {
  let state = EditorState.create({
    doc,
    selection: { anchor, head },
    extensions: multiCursor,
  });
  selectAllOccurrences({
    state,
    dispatch: (transaction) => (state = transaction.state),
  });
  return state.selection.ranges.map(({ from, to }) => `${from}-${to}`);
}

describe("selectAllOccurrences", () => {
  test("every occurrence of the word at the cursor", () => {
    expect(selected("кот и кот, кот", 1)).toEqual(["0-3", "6-9", "11-14"]);
  });

  test("every occurrence of what is selected", () => {
    expect(selected("ab abc ab", 0, 2)).toEqual(["0-2", "3-5", "7-9"]);
  });

  test("the word alone when there is no other", () => {
    expect(selected("one two", 1)).toEqual(["0-3"]);
  });

  test("nothing beside no word", () => {
    expect(selected("a  b", 2)).toEqual(["2-2"]);
  });
});
