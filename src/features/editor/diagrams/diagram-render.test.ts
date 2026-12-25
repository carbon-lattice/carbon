import { expect, test } from "bun:test";
import { tinted } from "./diagram-render";

test("a tint is the same of a color a build has shortened", () => {
  expect(tinted("#1f5fbf", "#ffffff")).toBe("#a5bfe5");
  expect(tinted("#1f5fbf", "#fff")).toBe("#a5bfe5");
});
