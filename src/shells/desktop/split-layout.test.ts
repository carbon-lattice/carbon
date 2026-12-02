import { describe, expect, test } from "bun:test";
import type { LayoutInfo, PaneInfo } from "../../features/workspace/workspace";
import { dividerAt, movedSizes, placeLayout } from "./split-layout";

const pane = (id: number): LayoutInfo => ({
  kind: "pane",
  pane: {
    id,
    tabs: [],
    activeTabId: null,
    path: null,
    canGoBack: false,
    canGoForward: false,
  } satisfies PaneInfo,
});

// row[1, column[2, 3]], the row split 1:3, the column in halves.
const layout: LayoutInfo = {
  kind: "split",
  id: 10,
  direction: "row",
  sizes: [0.25, 0.75],
  children: [
    pane(1),
    {
      kind: "split",
      id: 11,
      direction: "column",
      sizes: [0.5, 0.5],
      children: [pane(2), pane(3)],
    },
  ],
};

describe("placeLayout", () => {
  test("places the panes by the sizes of their splits", () => {
    const { panes, dividers } = placeLayout(layout);
    expect(panes.map((p) => [p.pane.id, p.rect])).toEqual([
      [1, { x: 0, y: 0, w: 0.25, h: 1 }],
      [2, { x: 0.25, y: 0, w: 0.75, h: 0.5 }],
      [3, { x: 0.25, y: 0.5, w: 0.75, h: 0.5 }],
    ]);
    expect(dividers.map((d) => [d.split, d.index, dividerAt(d)])).toEqual([
      [10, 1, 0.25],
      [11, 1, 0.5],
    ]);
  });

  test("takes the sizes being dragged in place of a split's own", () => {
    const { panes } = placeLayout(layout, { split: 10, sizes: [0.5, 0.5] });
    expect(panes[0].rect.w).toBe(0.5);
  });
});

describe("movedSizes", () => {
  const divider = placeLayout({
    kind: "split",
    id: 1,
    direction: "row",
    sizes: [0.2, 0.3, 0.5],
    children: [pane(2), pane(3), pane(4)],
  }).dividers[1];

  test("changes the two parts beside the line", () => {
    expect(movedSizes(divider, 0.6, 0.05).map((s) => +s.toFixed(3))).toEqual([
      0.2, 0.4, 0.4,
    ]);
  });

  test("keeps each part at least as large as asked", () => {
    expect(movedSizes(divider, 0.99, 0.1).map((s) => +s.toFixed(3))).toEqual([
      0.2, 0.7, 0.1,
    ]);
  });
});
