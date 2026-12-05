import { describe, expect, test } from "bun:test";
import { rangesOf } from "./ranges";

describe("rangesOf", () => {
  test("letters side by side make one range, in order", () => {
    expect(rangesOf([5, 0, 1, 2, 7, 6])).toEqual([
      { start: 0, end: 3 },
      { start: 5, end: 8 },
    ]);
  });

  test("none, none", () => {
    expect(rangesOf([])).toEqual([]);
  });
});
