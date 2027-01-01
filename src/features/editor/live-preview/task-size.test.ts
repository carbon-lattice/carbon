import { describe, expect, test } from "bun:test";
import { rawTaskShift } from "./task-size";

describe("rawTaskShift", () => {
  test("moves what is wider than the box to the left", () => {
    expect(rawTaskShift("- [ ]")).toBeCloseTo(-0.4018, 3);
    expect(rawTaskShift("- [x]")).toBeLessThan(rawTaskShift("- [ ]"));
  });

  test("moves the mark of a numbered task, which is narrower, right", () => {
    expect(rawTaskShift("[ ]")).toBeGreaterThan(0);
  });
});
