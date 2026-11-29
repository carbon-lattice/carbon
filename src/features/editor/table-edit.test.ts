import { describe, expect, test } from "bun:test";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import {
  editTable,
  splitRow,
  tableCellAtPos,
  tableChange,
  tableSize,
} from "./table-edit";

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
    expect(editTable(table, 1, 0, "rowAbove")).toEqual([
      ...table.slice(0, 3),
      "|   |   |",
      table[3]!,
    ]);
    expect(editTable(table, -1, 0, "rowBelow")).toEqual([
      ...table.slice(0, 2),
      "|   |   |",
      ...table.slice(2),
    ]);
  });

  test("moves, duplicates and deletes a row", () => {
    expect(editTable(table, 1, 0, "rowUp")).toEqual([
      ...table.slice(0, 2),
      table[3]!,
      table[2]!,
    ]);
    expect(editTable(table, 0, 0, "rowDuplicate")).toEqual([
      ...table.slice(0, 3),
      table[2]!,
      table[3]!,
    ]);
    expect(editTable(table, 0, 0, "rowDelete")).toEqual([
      ...table.slice(0, 2),
      table[3]!,
    ]);
  });

  test("leaves the header where it is", () => {
    expect(editTable(table, -1, 0, "rowAbove")).toBeNull();
    expect(editTable(table, -1, 0, "rowDelete")).toBeNull();
    expect(editTable(table, 0, 0, "rowUp")).toBeNull();
    expect(editTable(table, 1, 0, "rowDown")).toBeNull();
  });
});

describe("editTable: columns", () => {
  test("adds an empty column, with dashes in the delimiter row", () => {
    expect(editTable(table, 0, 0, "columnRight")).toEqual([
      "| A |   | B |",
      "| --- | --- | :-: |",
      "| 1 |   | 2 |",
      "| 3 |   | 4 |",
    ]);
  });

  test("moves a column with its alignment", () => {
    expect(editTable(table, 0, 1, "columnMoveLeft")).toEqual([
      "| B | A |",
      "| :-: | --- |",
      "| 2 | 1 |",
      "| 4 | 3 |",
    ]);
  });

  test("deletes a column, never the last", () => {
    expect(editTable(table, 0, 0, "columnDelete")).toEqual([
      "| B |",
      "| :-: |",
      "| 2 |",
      "| 4 |",
    ]);
    expect(editTable(["| A |", "| - |"], -1, 0, "columnDelete")).toBeNull();
  });

  test("fills a short row and puts pipes around rows without them", () => {
    expect(editTable(["A | B", "--|--", "1"], 0, 0, "columnMoveRight")).toEqual(
      ["| B|A |", "|--|--|", "|   |1|"],
    );
  });
});

describe("tableChange", () => {
  const doc = `Text\n\n${table.join("\n")}\n^table\n\nMore`;

  test("finds the cell of a table shown as Markdown", () => {
    const state = stateOf(doc);
    const from = doc.indexOf("| A");
    expect(tableCellAtPos(state, doc.indexOf("4"))).toEqual({
      from,
      row: 1,
      column: 1,
    });
    expect(tableCellAtPos(state, doc.indexOf(":-:"))?.row).toBe(-1);
    expect(tableCellAtPos(state, 0)).toBeNull();
    expect(tableSize(state, from)).toEqual({ rows: 2, columns: 2 });
  });

  test("changes only the lines it must, the block id kept", () => {
    const state = stateOf(doc);
    const cell = { from: doc.indexOf("| A"), row: 1, column: 0 };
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
