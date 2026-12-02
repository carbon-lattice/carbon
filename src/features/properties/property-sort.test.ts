import { describe, expect, test } from "bun:test";
import { sortProperties } from "./property-sort";

const list = [
  { key: "status", count: 2 },
  { key: "Author", count: 5 },
  { key: "date", count: 2 },
];
const keys = (sort: Parameters<typeof sortProperties>[1]) =>
  sortProperties(list, sort).map((p) => p.key);

describe("sortProperties", () => {
  test("by name, ignoring case, either way", () => {
    expect(keys("name-asc")).toEqual(["Author", "date", "status"]);
    expect(keys("name-desc")).toEqual(["status", "date", "Author"]);
  });

  test("by count, the same count by name", () => {
    expect(keys("count-desc")).toEqual(["Author", "date", "status"]);
    expect(keys("count-asc")).toEqual(["date", "status", "Author"]);
  });
});
