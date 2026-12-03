import { describe, expect, test } from "bun:test";
import { hexToHsv, hsvToHex, readHex, withRecent } from "./color";

describe("colors of the color picker", () => {
  test("a typed color is read with or without # and in short form", () => {
    expect(readHex("#00A896")).toBe("#00a896");
    expect(readHex(" 00a896 ")).toBe("#00a896");
    expect(readHex("#0a9")).toBe("#00aa99");
    expect(readHex("#00a89")).toBeUndefined();
    expect(readHex("teal")).toBeUndefined();
  });

  test("hex goes into HSV and back", () => {
    for (const hex of ["#00a896", "#ffffff", "#000000", "#e0457b", "#3b82f6"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
    expect(hexToHsv("#ff0000")).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv("#808080").s).toBe(0);
    expect(hsvToHex({ h: 120, s: 1, v: 1 })).toBe("#00ff00");
  });

  test("a recent color goes first, once, and the list stays short", () => {
    expect(withRecent(["#111111", "#222222"], "#222222", 8)).toEqual([
      "#222222",
      "#111111",
    ]);
    expect(withRecent(["#111111", "#222222"], "#333333", 2)).toEqual([
      "#333333",
      "#111111",
    ]);
  });
});
