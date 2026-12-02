import { describe, expect, test } from "bun:test";
import { placesIn, rangeBounds, stepPlace } from "./table-places";

describe("rangeBounds", () => {
  test("spans the range whichever way it was made", () => {
    expect(
      rangeBounds(
        { anchor: { row: 2, column: 1 }, head: { row: 0, column: 0 } },
        3,
        2,
      ),
    ).toEqual({ top: 0, bottom: 2, left: 0, right: 1 });
  });

  test("is kept to the table, the header as row -1", () => {
    expect(
      rangeBounds(
        { anchor: { row: -5, column: -1 }, head: { row: 9, column: 9 } },
        2,
        3,
      ),
    ).toEqual({ top: -1, bottom: 1, left: 0, right: 2 });
  });

  test("nothing without a range", () => {
    expect(rangeBounds(null, 2, 2)).toBeNull();
  });
});

describe("placesIn", () => {
  test("lists the cells row by row", () => {
    expect(placesIn({ top: -1, bottom: 0, left: 1, right: 2 })).toEqual([
      { row: -1, column: 1 },
      { row: -1, column: 2 },
      { row: 0, column: 1 },
      { row: 0, column: 2 },
    ]);
  });
});

describe("stepPlace", () => {
  test("goes on to the next row after the last column", () => {
    expect(stepPlace({ row: -1, column: 1 }, 1, 2, 2)).toEqual({
      row: 0,
      column: 0,
    });
  });

  test("goes back to the row above before the first column", () => {
    expect(stepPlace({ row: 0, column: 0 }, -1, 2, 2)).toEqual({
      row: -1,
      column: 1,
    });
  });

  test("nothing past the ends of the table", () => {
    expect(stepPlace({ row: 1, column: 1 }, 1, 2, 2)).toBeNull();
    expect(stepPlace({ row: -1, column: 0 }, -1, 2, 2)).toBeNull();
  });
});
