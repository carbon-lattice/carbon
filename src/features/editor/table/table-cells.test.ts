import { describe, expect, test } from "bun:test";
import { cellChange, cellOf, rangeText } from "./table-cells";
import type { Cell, TableModel } from "./table-model";

const cell = (raw: string, from: number): Cell => ({
  content: [],
  raw,
  from,
  to: from + raw.length,
  gapFrom: from - 1,
  gapTo: from + raw.length + 1,
});
// | a | b |
// |---|---|
// | 1 |
const model: TableModel = {
  header: { cells: [cell("a", 2), cell("b", 6)], end: 9, closed: true },
  rows: [{ cells: [cell("1", 22)], end: 25, closed: true }],
  align: [null, null],
  length: 25,
};

describe("cellOf", () => {
  test("the header is row -1", () => {
    expect(cellOf(model, { row: -1, column: 1 })?.raw).toBe("b");
    expect(cellOf(model, { row: 0, column: 1 })).toBeUndefined();
  });
});

describe("cellChange", () => {
  test("replaces the text of a cell, where the table starts", () => {
    expect(cellChange(model, 100, { row: -1, column: 0 }, "x")).toEqual({
      from: 102,
      to: 103,
      insert: "x",
    });
  });

  test("nothing when the text is the same", () => {
    expect(cellChange(model, 0, { row: -1, column: 0 }, "a")).toBeNull();
  });

  test("adds a cell past the end of a short row", () => {
    expect(cellChange(model, 0, { row: 0, column: 1 }, "2")).toEqual({
      from: 25,
      insert: " 2 |",
    });
  });
});

describe("rangeText", () => {
  test("rows split by tabs, missing cells empty", () => {
    expect(rangeText(model, { top: -1, bottom: 0, left: 0, right: 1 })).toBe(
      "a\tb\n1\t",
    );
  });
});
