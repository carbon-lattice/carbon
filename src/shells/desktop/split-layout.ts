import type {
  LayoutInfo,
  PaneInfo,
  SplitDirection,
} from "../../features/workspace/workspace";

/** A part of the note area, as shares of its width and height. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A pane and where it stands. */
export interface PlacedPane {
  pane: PaneInfo;
  rect: Rect;
}

/** The line between two parts of a split, which resizes them. */
export interface Divider {
  /** The split, by its id. */
  split: number;
  direction: SplitDirection;
  /** Between the parts at `index - 1` and `index`. */
  index: number;
  /** Where the split stands. */
  rect: Rect;
  /** The sizes of the parts of the split. */
  sizes: readonly number[];
}

/** Sizes to use for a split in place of its own, while its line is dragged. */
export interface SizesOverride {
  split: number;
  sizes: readonly number[];
}

/**
 * Where each pane of `layout` stands, in reading order, and each line
 * between the parts of a split.
 */
export function placeLayout(
  layout: LayoutInfo,
  override: SizesOverride | null = null,
): { panes: PlacedPane[]; dividers: Divider[] } {
  const panes: PlacedPane[] = [];
  const dividers: Divider[] = [];
  const place = (node: LayoutInfo, rect: Rect) => {
    if (node.kind === "pane") {
      panes.push({ pane: node.pane, rect });
      return;
    }
    const sizes =
      override?.split === node.id && override.sizes.length === node.sizes.length
        ? override.sizes
        : node.sizes;
    let start = 0;
    node.children.forEach((child, index) => {
      if (index > 0) {
        dividers.push({
          split: node.id,
          direction: node.direction,
          index,
          rect,
          sizes,
        });
      }
      const size = sizes[index];
      place(
        child,
        node.direction === "row"
          ? {
              x: rect.x + start * rect.w,
              y: rect.y,
              w: size * rect.w,
              h: rect.h,
            }
          : {
              x: rect.x,
              y: rect.y + start * rect.h,
              w: rect.w,
              h: size * rect.h,
            },
      );
      start += size;
    });
  };
  place(layout, { x: 0, y: 0, w: 1, h: 1 });
  return { panes, dividers };
}

/** Where the line `divider` stands along its split, as a share of it. */
export function dividerAt(divider: Divider): number {
  return divider.sizes
    .slice(0, divider.index)
    .reduce((sum, size) => sum + size, 0);
}

/**
 * The sizes of the split of `divider` with its line moved to `at`, a share
 * of the split, so the two parts beside it change and the rest stay. Each
 * keeps at least `min`, a share of the split, if there is room for it.
 */
export function movedSizes(
  divider: Divider,
  at: number,
  min: number,
): number[] {
  const { sizes, index } = divider;
  const start = sizes.slice(0, index - 1).reduce((sum, size) => sum + size, 0);
  const pair = sizes[index - 1] + sizes[index];
  const least = Math.min(min, pair / 2);
  const before = Math.max(least, Math.min(pair - least, at - start));
  return sizes.map((size, i) =>
    i === index - 1 ? before : i === index ? pair - before : size,
  );
}

/** A share as a CSS percentage, of the note area. */
export function percent(share: number): string {
  return `${share * 100}%`;
}

/**
 * Whether a share of the area is at its start, or reaches its end: a
 * little room for the sums of shares, which are not exact.
 */
export const atStart = (share: number) => share < 1e-6;
export const atEnd = (share: number) => share > 1 - 1e-6;
