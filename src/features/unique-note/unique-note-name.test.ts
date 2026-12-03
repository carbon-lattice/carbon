import { describe, expect, test } from "bun:test";
import { uniqueNoteName } from "./unique-note-name";

describe("uniqueNoteName", () => {
  test("the date and the minute", () => {
    expect(uniqueNoteName(new Date(2026, 11, 3, 15, 30, 59))).toBe(
      "202612031530.md",
    );
    expect(uniqueNoteName(new Date(2026, 0, 5, 7, 4))).toBe("202601050704.md");
  });

  test("a number for another note of the same minute", () => {
    expect(uniqueNoteName(new Date(2026, 11, 3, 15, 30), 2)).toBe(
      "202612031530-2.md",
    );
  });
});
