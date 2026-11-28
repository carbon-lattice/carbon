import { describe, expect, test } from "bun:test";
import { onAccentColor, parseHexColor } from "./accent";

describe("the accent color", () => {
  test("a stored color is #rrggbb", () => {
    expect(parseHexColor("#0D9488")).toBe("#0d9488");
    expect(parseHexColor("#fff")).toBeUndefined();
    expect(parseHexColor("teal")).toBeUndefined();
    expect(parseHexColor("")).toBeUndefined();
  });

  test("marks on it are dark on a light color, white on a dark one", () => {
    expect(onAccentColor("#2dd4bf")).toBe("#0e0f10");
    expect(onAccentColor("#ffff00")).toBe("#0e0f10");
    expect(onAccentColor("#0d9488")).toBe("#ffffff");
    expect(onAccentColor("#1e3a8a")).toBe("#ffffff");
  });
});
