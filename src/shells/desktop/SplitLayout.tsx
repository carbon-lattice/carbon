import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useT } from "../../features/i18n/i18n";
import type { LayoutInfo, PaneInfo } from "../../features/workspace/workspace";
import { startLayoutMotion } from "./layout-motion";
import {
  atEnd,
  atStart,
  dividerAt,
  movedSizes,
  percent,
  placeLayout,
  type Divider,
  type SizesOverride,
} from "./split-layout";

/** Which sides of the note area a pane touches. */
export interface PanePlace {
  top: boolean;
  left: boolean;
  right: boolean;
}

interface SplitLayoutProps {
  layout: LayoutInfo;
  /** What a pane shows; it fills the place it is given. */
  renderPane: (pane: PaneInfo, place: PanePlace) => ReactNode;
  /** A line between parts of a split was dragged to new sizes. */
  onResize: (split: number, sizes: readonly number[]) => void;
}

/**
 * The left edge of a pane at the top, not at the left: a line from below
 * the top row down, so the top row runs on across the window, one
 * header, with no line between the tabs of the panes.
 */
const TOP_ROW_FREE_EDGE =
  "before:pointer-events-none before:absolute before:top-bar before:bottom-0 before:left-0 before:z-10 before:border-l before:border-line";

/** The narrowest and the lowest a pane is dragged, in pixels. */
const PANE_MIN_WIDTH = 240;
const PANE_MIN_HEIGHT = 120;

/**
 * The panes of the note area, split side by side and one above another as
 * `layout` says, with a line between the parts of each split to drag.
 *
 * Every pane is a child of the area, at the place its splits give it, not
 * nested in them: a pane split, or one whose neighbour closes, keeps its
 * editor, with its cursor, scroll and undo.
 */
export function SplitLayout({
  layout,
  renderPane,
  onResize,
}: SplitLayoutProps) {
  const area = useRef<HTMLDivElement>(null);
  /** The sizes of the split whose line is being dragged, as it goes. */
  const [override, setOverride] = useState<SizesOverride | null>(null);
  const { panes, dividers } = placeLayout(layout, override);

  return (
    <div ref={area} className="relative min-h-0 min-w-0 flex-1">
      {panes.map(({ pane, rect }) => {
        const place: PanePlace = {
          top: atStart(rect.y),
          left: atStart(rect.x),
          right: atEnd(rect.x + rect.w),
        };
        return (
          <div
            key={pane.id}
            className={`absolute flex min-h-0 min-w-0 flex-col ${
              place.left
                ? ""
                : place.top
                  ? TOP_ROW_FREE_EDGE
                  : "border-l border-line"
            } ${place.top ? "" : "border-t border-line"}`}
            style={{
              left: percent(rect.x),
              top: percent(rect.y),
              width: percent(rect.w),
              height: percent(rect.h),
            }}
          >
            {renderPane(pane, place)}
          </div>
        );
      })}
      {dividers.map((divider) => (
        <SplitDivider
          key={`${divider.split}:${divider.index}`}
          divider={divider}
          area={area}
          onMove={(sizes) => setOverride({ split: divider.split, sizes })}
          onEnd={(sizes) => {
            setOverride(null);
            if (sizes !== null) onResize(divider.split, sizes);
          }}
        />
      ))}
    </div>
  );
}

interface SplitDividerProps {
  divider: Divider;
  area: RefObject<HTMLDivElement | null>;
  onMove: (sizes: readonly number[]) => void;
  /** The drag ended, at these sizes; `null` if they did not change. */
  onEnd: (sizes: readonly number[] | null) => void;
}

/**
 * The line between two parts of a split: dragged, it moves, and the two
 * parts beside it change size; a double click makes them alike. It is not
 * seen itself, as the edge of a side panel (`ResizeHandle`): the border of
 * the pane after it is the line, and a thin line over it is lit after a
 * moment under the pointer and all the while it is dragged.
 */
function SplitDivider({ divider, area, onMove, onEnd }: SplitDividerProps) {
  const t = useT();
  const { rect, direction } = divider;
  const row = direction === "row";
  const at = dividerAt(divider);
  const [dragging, setDragging] = useState(false);
  /** The sizes the drag left last, to keep as it ends. */
  const last = useRef<readonly number[] | null>(null);
  const endMotion = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      selectText(true);
      endMotion.current?.();
    },
    [],
  );

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = area.current?.getBoundingClientRect();
    if (box === undefined) return;
    // From the start of the split, as a share of it.
    const length = (row ? box.width * rect.w : box.height * rect.h) || 1;
    const offset = row
      ? event.clientX - box.left - rect.x * box.width
      : event.clientY - box.top - rect.y * box.height;
    const min = (row ? PANE_MIN_WIDTH : PANE_MIN_HEIGHT) / length;
    const sizes = movedSizes(divider, offset / length, min);
    last.current = sizes;
    onMove(sizes);
  }

  // A line between panes at the top starts below the top row, as their
  // edge does (`TOP_ROW_FREE_EDGE`).
  const fromTop = row && atStart(rect.y);
  const position = row
    ? {
        left: percent(rect.x + at * rect.w),
        top: fromTop ? `var(--spacing-bar)` : percent(rect.y),
        height: fromTop
          ? `calc(${percent(rect.h)} - var(--spacing-bar))`
          : percent(rect.h),
      }
    : {
        top: percent(rect.y + at * rect.h),
        left: percent(rect.x),
        width: percent(rect.w),
      };

  return (
    <div
      role="separator"
      aria-orientation={row ? "vertical" : "horizontal"}
      aria-label={t("shell.resizePanes")}
      data-dragging={dragging || undefined}
      // As wide out of the line as into it, over the border of the pane
      // after it, so it is easy to catch.
      className={`group absolute z-10 touch-none ${
        row
          ? "w-2.5 -translate-x-1/2 cursor-col-resize"
          : "h-2.5 -translate-y-1/2 cursor-row-resize"
      }`}
      style={position}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        // Not the start of a text selection, which the drag would stretch.
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        selectText(false, row ? "col" : "row");
        endMotion.current?.();
        endMotion.current = startLayoutMotion();
        last.current = null;
        setDragging(true);
      }}
      onPointerMove={drag}
      onLostPointerCapture={() => {
        selectText(true);
        endMotion.current?.();
        endMotion.current = null;
        setDragging(false);
        onEnd(last.current);
        last.current = null;
      }}
      onDoubleClick={() => {
        const { sizes, index } = divider;
        const half = (sizes[index - 1] + sizes[index]) / 2;
        onEnd(
          sizes.map((size, i) =>
            i === index - 1 || i === index ? half : size,
          ),
        );
      }}
    >
      <div
        aria-hidden="true"
        // A border, not a background: as thick at any place.
        className={`pointer-events-none absolute border-transparent transition-colors delay-0 duration-100 group-hover:border-line-strong group-hover:delay-150 group-data-dragging:border-line-strong group-data-dragging:delay-0 motion-reduce:transition-none ${
          row
            ? "inset-y-0 left-1/2 -translate-x-1/2 border-l-2"
            : "inset-x-0 top-1/2 -translate-y-1/2 border-t-2"
        }`}
      />
    </div>
  );
}

/**
 * Lets text in the window be selected, or not: not while a line between
 * panes is dragged. Meanwhile the pointer keeps the look of the line all
 * over the window (`data-panel-resizing`, `index.css`).
 */
function selectText(allowed: boolean, cursor?: "col" | "row"): void {
  const root = document.documentElement;
  root.style.userSelect = allowed ? "" : "none";
  root.style.webkitUserSelect = allowed ? "" : "none";
  if (allowed) delete root.dataset.panelResizing;
  else root.dataset.panelResizing = cursor === "row" ? "row" : "";
}
