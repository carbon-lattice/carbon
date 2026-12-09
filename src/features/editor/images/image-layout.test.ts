import { describe, expect, test } from "bun:test";
import { parseImageAlt } from "./image-layout";

describe("parseImageAlt", () => {
  test("reads the width after the alt text", () => {
    expect(parseImageAlt("Cat|300")).toEqual({ alt: "Cat", width: 300 });
    expect(parseImageAlt("Cat | 300x200")).toEqual({ alt: "Cat", width: 300 });
    expect(parseImageAlt("Cat|right|300")).toEqual({ alt: "Cat", width: 300 });
  });

  test("plain alt text has no layout", () => {
    expect(parseImageAlt("A cat")).toEqual({ alt: "A cat", width: null });
    expect(parseImageAlt("")).toEqual({ alt: "", width: null });
    expect(parseImageAlt("Cat|centre|0").width).toBeNull();
  });
});
