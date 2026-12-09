import { describe, expect, test } from "bun:test";
import { dropTarget, itemAt } from "./table-drag";

const items = [
  { start: 0, end: 10 },
  { start: 10, end: 30 },
  { start: 30, end: 40 },
];

describe("dropTarget", () => {
  test("goes beyond an item past its middle", () => {
    expect(dropTarget(items, 36, 0)).toEqual({ index: 2, edge: 40 });
    expect(dropTarget(items, 21, 0)).toEqual({ index: 1, edge: 30 });
    expect(dropTarget(items, 19, 0)).toEqual({ index: 0, edge: 10 });
  });

  test("moving up, the items above stay counted", () => {
    expect(dropTarget(items, 2, 2)).toEqual({ index: 0, edge: 0 });
    expect(dropTarget(items, 12, 2)).toEqual({ index: 1, edge: 10 });
    expect(dropTarget(items, 50, 2)).toEqual({ index: 2, edge: 40 });
  });

  test("no items, no place", () => {
    expect(dropTarget([], 5, 0)).toBeNull();
  });
});

describe("itemAt", () => {
  test("the item under the pointer, or none", () => {
    expect(itemAt(items, 0)).toBe(0);
    expect(itemAt(items, 10)).toBe(1);
    expect(itemAt(items, 39)).toBe(2);
    expect(itemAt(items, 40)).toBeNull();
    expect(itemAt(items, -1)).toBeNull();
  });
});
