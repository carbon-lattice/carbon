import { describe, expect, test } from "bun:test";
import { parseImageAlt, withImageFloat } from "./image-layout";

describe("parseImageAlt", () => {
  test("reads the side and the width after the alt text", () => {
    expect(parseImageAlt("Cat|right|300")).toEqual({
      alt: "Cat",
      float: "right",
      width: 300,
    });
    expect(parseImageAlt("Cat | Left | 300x200")).toEqual({
      alt: "Cat",
      float: "left",
      width: 300,
    });
  });

  test("plain alt text has no layout", () => {
    expect(parseImageAlt("A cat")).toEqual({
      alt: "A cat",
      float: null,
      width: null,
    });
    expect(parseImageAlt("")).toEqual({ alt: "", float: null, width: null });
    expect(parseImageAlt("Cat|centre|0").float).toBeNull();
  });
});

describe("withImageFloat", () => {
  test("sets the side right after the alt text, the rest kept", () => {
    expect(withImageFloat("Cat", "left")).toBe("Cat|left");
    expect(withImageFloat("Cat|300", "right")).toBe("Cat|right|300");
    expect(withImageFloat("Cat|left|300", "right")).toBe("Cat|right|300");
    expect(withImageFloat("|300", "left")).toBe("|left|300");
  });

  test("takes the side away", () => {
    expect(withImageFloat("Cat|right|300", null)).toBe("Cat|300");
    expect(withImageFloat("Cat|left", null)).toBe("Cat");
  });
});
