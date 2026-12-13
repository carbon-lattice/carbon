import { describe, expect, test } from "bun:test";
import {
  columnKeys,
  nowrapColumnPreference,
  nowrapColumnsOf,
  setNowrapColumns,
} from "./nowrap-columns";

describe("columns kept to one line", () => {
  test("a column is told by its table and its header", () => {
    expect(columnKeys("Time|Plan", "| Time |  Plan |")).toEqual([
      "Time|Plan\nTime",
      "Time|Plan\nPlan",
    ]);
  });

  test("columns are kept to one line by note", () => {
    nowrapColumnPreference.reset();
    setNowrapColumns("a.md", ["T\nA", "T\nB"], true);
    setNowrapColumns("b.md", ["T\nA"], true);
    expect(nowrapColumnsOf("a.md")).toEqual(["T\nA", "T\nB"]);
    setNowrapColumns("a.md", ["T\nA", "T\nB"], false);
    expect(nowrapColumnPreference.get()).toEqual({ "b.md": ["T\nA"] });
    expect(nowrapColumnsOf(undefined)).toEqual([]);
    nowrapColumnPreference.reset();
  });
});
