import { describe, expect, test } from "bun:test";
import { isRecord } from "./guards";
import { clamp } from "./numbers";

describe("clamp", () => {
  test("keeps a value between its ends", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });
});

describe("isRecord", () => {
  test("only plain objects", () => {
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord([1])).toBe(false);
    expect(isRecord("x")).toBe(false);
  });
});
