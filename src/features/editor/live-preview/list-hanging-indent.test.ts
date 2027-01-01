import { expect, test } from "bun:test";
import { TABBED_INDENT } from "./list-hanging-indent";

const indentOf = (line: string) => line.match(TABBED_INDENT)?.[0] ?? null;

test("finds the indent of a list line with a tab in it", () => {
  expect(indentOf("\t- [ ] task")).toBe("\t");
  expect(indentOf("\t\t* item")).toBe("\t\t");
  expect(indentOf("  \t10. item")).toBe("  \t");
});

test("not one of spaces, nor a tab elsewhere", () => {
  expect(indentOf("    - item")).toBeNull();
  expect(indentOf("- item\t- more")).toBeNull();
  expect(indentOf("\ttext")).toBeNull();
});
