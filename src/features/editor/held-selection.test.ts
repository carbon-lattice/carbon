import { RectangleMarker } from "@codemirror/view";
import { describe, expect, test } from "bun:test";
import { withinColumn } from "./held-selection";

const marker = (left: number, width: number) =>
  new RectangleMarker("cm-heldSelection", left, 10, width, 20);

describe("withinColumn", () => {
  test("cuts off the padding at either side", () => {
    const [first, last] = withinColumn(
      [marker(100, 700), marker(0, 300)],
      32,
      768,
    );
    expect([first.left, first.width]).toEqual([100, 668]);
    expect([last.left, last.width]).toEqual([32, 268]);
    expect([last.top, last.height]).toEqual([10, 20]);
  });

  test("places them from the edge of the text", () => {
    const [cut] = withinColumn([marker(200, 700)], 232, 800, 200);
    expect([cut.left, cut.width]).toEqual([32, 568]);
  });

  test("leaves out what is wholly in the padding", () => {
    expect(withinColumn([marker(0, 32), marker(768, 32)], 32, 768)).toEqual([]);
  });
});
