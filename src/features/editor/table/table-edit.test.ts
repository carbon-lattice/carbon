import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import {
  editTable,
  moveInTable,
  spanAfter,
  splitRow,
  tableCellAtPos,
  tableChange,
  tableMove,
  tableSize,
} from "./table-edit";

/** One cell, as the menu opened on it. */
const at = (row: number, column: number) => ({
  top: row,
  bottom: row,
  left: column,
  right: column,
});

const table = ["| A | B |", "| --- | :-: |", "| 1 | 2 |", "| 3 | 4 |"];

function stateOf(doc: string): EditorState {
  const state = EditorState.create({
    doc,
    extensions: markdown({ base: markdownLanguage }),
  });
  ensureSyntaxTree(state, state.doc.length, 5000);
  return state;
}

describe("splitRow", () => {
  test("splits at pipes not escaped, the outer ones close no cell", () => {
    expect(splitRow("| a | b \\| c |").cells).toEqual([" a ", " b \\| c "]);
    expect(splitRow("a | b").cells).toEqual(["a ", " b"]);
    expect(splitRow("| a |  |").cells).toEqual([" a ", "  "]);
  });
});

describe("editTable: rows", () => {
  test("adds an empty row above and below", () => {
    expect(editTable(table, at(1, 0), "rowAbove")).toEqual([
      ...table.slice(0, 3),
      "|   |   |",
      table[3]!,
    ]);
    expect(editTable(table, at(-1, 0), "rowBelow")).toEqual([
      ...table.slice(0, 2),
      "|   |   |",
      ...table.slice(2),
    ]);
  });

  test("moves, duplicates and deletes a row", () => {
    expect(editTable(table, at(1, 0), "rowUp")).toEqual([
      ...table.slice(0, 2),
      table[3]!,
      table[2]!,
    ]);
    expect(editTable(table, at(0, 0), "rowDuplicate")).toEqual([
      ...table.slice(0, 3),
      table[2]!,
      table[3]!,
    ]);
    expect(editTable(table, at(0, 0), "rowDelete")).toEqual([
      ...table.slice(0, 2),
      table[3]!,
    ]);
  });

  test("leaves the header where it is", () => {
    expect(editTable(table, at(-1, 0), "rowAbove")).toBeNull();
    expect(editTable(table, at(-1, 0), "rowDelete")).toBeNull();
    expect(editTable(table, at(0, 0), "rowUp")).toBeNull();
    expect(editTable(table, at(1, 0), "rowDown")).toBeNull();
  });
});

describe("editTable: columns", () => {
  test("adds an empty column, with dashes in the delimiter row", () => {
    expect(editTable(table, at(0, 0), "columnRight")).toEqual([
      "| A |   | B |",
      "| --- | --- | :-: |",
      "| 1 |   | 2 |",
      "| 3 |   | 4 |",
    ]);
  });

  test("moves a column with its alignment", () => {
    expect(editTable(table, at(0, 1), "columnMoveLeft")).toEqual([
      "| B | A |",
      "| :-: | --- |",
      "| 2 | 1 |",
      "| 4 | 3 |",
    ]);
  });

  test("deletes a column, never the last", () => {
    expect(editTable(table, at(0, 0), "columnDelete")).toEqual([
      "| B |",
      "| :-: |",
      "| 2 |",
      "| 4 |",
    ]);
    expect(editTable(["| A |", "| - |"], at(-1, 0), "columnDelete")).toBeNull();
  });

  test("fills a short row and puts pipes around rows without them", () => {
    expect(
      editTable(["A | B", "--|--", "1"], at(0, 0), "columnMoveRight"),
    ).toEqual(["| B|A |", "|--|--|", "|   |1|"]);
  });
});

describe("tableChange", () => {
  const doc = `Text\n\n${table.join("\n")}\n^table\n\nMore`;

  test("finds the cell of a table shown as Markdown", () => {
    const state = stateOf(doc);
    const from = doc.indexOf("| A");
    expect(tableCellAtPos(state, doc.indexOf("4"))).toEqual({
      from,
      ...at(1, 1),
    });
    expect(tableCellAtPos(state, doc.indexOf(":-:"))?.top).toBe(-1);
    expect(tableCellAtPos(state, 0)).toBeNull();
    expect(tableSize(state, from)).toEqual({ rows: 2, columns: 2 });
  });

  test("changes only the lines it must, the block id kept", () => {
    const state = stateOf(doc);
    const cell = { from: doc.indexOf("| A"), ...at(1, 0) };
    const apply = (action: Parameters<typeof tableChange>[2]) =>
      state
        .update({ changes: tableChange(state, cell, action)! })
        .state.doc.toString();
    expect(apply("rowDelete")).toBe(
      `Text\n\n${table.slice(0, 3).join("\n")}\n^table\n\nMore`,
    );
    expect(apply("rowBelow")).toBe(
      `Text\n\n${[...table, "|   |   |"].join("\n")}\n^table\n\nMore`,
    );
    expect(apply("rowUp")).toBe(
      `Text\n\n${[...table.slice(0, 2), table[3], table[2]].join("\n")}\n^table\n\nMore`,
    );
  });
});

describe("editTable: selected cells", () => {
  const wide = [
    "| A | B | C |",
    "| - | - | - |",
    "| 1 | 2 | 3 |",
    "| 4 | 5 | 6 |",
    "| 7 | 8 | 9 |",
  ];
  const columns = { top: -1, bottom: 2, left: 0, right: 1 };
  const rows = { top: 1, bottom: 2, left: 0, right: 2 };

  test("moves the selected columns together", () => {
    expect(editTable(wide, columns, "columnMoveRight")).toEqual([
      "| C | A | B |",
      "| - | - | - |",
      "| 3 | 1 | 2 |",
      "| 6 | 4 | 5 |",
      "| 9 | 7 | 8 |",
    ]);
    expect(editTable(wide, columns, "columnMoveLeft")).toBeNull();
    expect(spanAfter(columns, "columnMoveRight")).toEqual({
      ...columns,
      left: 1,
      right: 2,
    });
  });

  test("moves, duplicates and deletes the selected rows", () => {
    expect(editTable(wide, rows, "rowUp")).toEqual([
      ...wide.slice(0, 2),
      wide[3]!,
      wide[4]!,
      wide[2]!,
    ]);
    expect(editTable(wide, rows, "rowDown")).toBeNull();
    expect(editTable(wide, rows, "rowDuplicate")).toEqual([
      ...wide,
      wide[3]!,
      wide[4]!,
    ]);
    expect(editTable(wide, rows, "rowDelete")).toEqual(wide.slice(0, 3));
    expect(spanAfter(rows, "rowUp")).toEqual({ ...rows, top: 0, bottom: 1 });
  });

  test("never deletes every column", () => {
    expect(
      editTable(wide, { ...columns, right: 2 }, "columnDelete"),
    ).toBeNull();
    expect(editTable(wide, columns, "columnDelete")).toEqual([
      "| C |",
      "| - |",
      "| 3 |",
      "| 6 |",
      "| 9 |",
    ]);
  });
});

describe("numberRows", () => {
  test("puts a column of the numbers of the rows first", () => {
    const lines = ["| A | B |", "| --- | :-: |", "| 1 | 2 |", "| 3 |"];
    const span = { top: 0, bottom: 0, left: 1, right: 1 };
    expect(editTable(lines, span, "numberRows")).toEqual([
      "| # | A | B |",
      "| --- | --- | :-: |",
      "| 1 | 1 | 2 |",
      "| 2 | 3 |",
    ]);
    expect(spanAfter(span, "numberRows")).toEqual({
      ...span,
      left: 2,
      right: 2,
    });
  });
});

describe("moveInTable", () => {
  const rows = [
    "| A | B | C |",
    "| --- | :-: | --: |",
    "| 1 | 2 | 3 |",
    "| 4 | 5 |",
    "| 7 | 8 | 9 |",
  ];

  test("moves a row of the body, the header staying first", () => {
    expect(moveInTable(rows, "row", 0, 2)).toEqual([
      rows[0],
      rows[1],
      rows[3],
      rows[4],
      rows[2],
    ]);
    expect(moveInTable(rows, "row", 2, 0)).toEqual([
      rows[0],
      rows[1],
      rows[4],
      rows[2],
      rows[3],
    ]);
  });

  test("moves a column with its alignment, a short row filled", () => {
    expect(moveInTable(rows, "column", 0, 2)).toEqual([
      "| B | C | A |",
      "| :-: | --: | --- |",
      "| 2 | 3 | 1 |",
      "| 5 |   | 4 |",
      "| 8 | 9 | 7 |",
    ]);
    expect(moveInTable(rows, "column", 2, 1)).toEqual([
      "| A | C | B |",
      "| --- | --: | :-: |",
      "| 1 | 3 | 2 |",
      "| 4 |   | 5 |",
      "| 7 | 9 | 8 |",
    ]);
  });

  test("moves the header, the row first then taking its place", () => {
    expect(moveInTable(rows, "row", -1, 1)).toEqual([
      rows[2],
      rows[1],
      rows[3],
      rows[0],
      rows[4],
    ]);
    expect(moveInTable(rows, "row", 2, -1)).toEqual([
      rows[4],
      rows[1],
      rows[0],
      rows[2],
      rows[3],
    ]);
  });

  test("a short row come to be the header is filled", () => {
    expect(moveInTable(rows, "row", 1, -1)).toEqual([
      "| 4 | 5 |   |",
      rows[1],
      rows[0],
      rows[2],
      rows[4],
    ]);
  });

  test("a long row come to be the header widens the delimiter row", () => {
    const long = ["| A | B |", "| --- | --- |", "| 1 | 2 | 3 |"];
    expect(moveInTable(long, "row", 0, -1)).toEqual([
      "| 1 | 2 | 3 |",
      "| --- | --- | --- |",
      "| A | B |",
    ]);
  });

  test("nothing to move", () => {
    expect(moveInTable(rows, "row", 1, 1)).toBeNull();
    expect(moveInTable(rows, "row", 0, 3)).toBeNull();
    expect(moveInTable(rows, "row", -2, 0)).toBeNull();
    expect(moveInTable(rows, "column", -1, 0)).toBeNull();
  });

  test("as a change in the note, the block id kept", () => {
    const doc = `Text\n\n${table.join("\n")}\n^table\n\nMore`;
    const state = stateOf(doc);
    const change = tableMove(state, doc.indexOf("| A"), "row", 1, 0);
    expect(state.update({ changes: change! }).state.doc.toString()).toBe(
      `Text\n\n${[...table.slice(0, 2), table[3], table[2]].join("\n")}\n^table\n\nMore`,
    );
  });
});
