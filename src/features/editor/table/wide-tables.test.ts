import { describe, expect, test } from "bun:test";
import {
  setWideTable,
  tableKey,
  wideTableListPreference,
  wideTablesOf,
  wideTablesPreference,
} from "./wide-tables";

describe("wide tables", () => {
  test("a table is told by the text of its header cells", () => {
    expect(tableKey("| Name |  Age |")).toBe("Name|Age");
    expect(tableKey("Name | Age")).toBe("Name|Age");
  });

  test("tables are stretched one by one, by note, or all", () => {
    wideTableListPreference.reset();
    wideTablesPreference.reset();
    setWideTable("a.md", "A|B", true);
    setWideTable("a.md", "C", true);
    setWideTable("b.md", "A|B", true);
    expect(wideTablesOf("a.md")).toEqual({ all: false, keys: ["A|B", "C"] });
    setWideTable("a.md", "A|B", false);
    setWideTable("b.md", "A|B", false);
    expect(wideTableListPreference.get()).toEqual({ "a.md": ["C"] });
    wideTablesPreference.set(true);
    expect(wideTablesOf("c.md")).toEqual({ all: true, keys: [] });
    wideTablesPreference.reset();
  });
});
