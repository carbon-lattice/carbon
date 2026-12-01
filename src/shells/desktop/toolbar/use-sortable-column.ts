import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";

/** How far the pointer goes with the button held before a drag starts. */
const DRAG_START = 4;

/** How long the items take to slide to their places, in milliseconds. */
const SLIDE_MS = 160;

const SLIDE = `transform ${SLIDE_MS}ms cubic-bezier(0.2, 0, 0, 1)`;

/** Whether the system asks for less motion. */
function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** An item pressed, and dragged once the pointer went far enough. */
interface Press {
  id: string;
  /** Its place among the items. */
  from: number;
  pointerId: number;
  /** Where the pointer went down. */
  y: number;
  /** The top of the first item and the height of one, as they were. */
  top: number;
  height: number;
  dragging: boolean;
}

/**
 * An item on the move: dragged, with the pointer `dy` from where it went
 * down, or settling, sliding to the place `to` before the order changes.
 */
export interface SortMove {
  id: string;
  from: number;
  to: number;
  height: number;
  dy: number;
  /** Sliding to `to`; then moved there if `commit`, else put back. */
  settling: boolean;
  commit: boolean;
}

/**
 * Puts the items of a column, all of one height, in another order. An
 * item dragged up or down follows the pointer, and the others slide out
 * of its way as it passes; let go, it slides into the place it is over
 * and `onMove` keeps it there. Escape slides it back. A drag does not
 * click the item. Alt+Up and Alt+Down move the item with the focus by
 * one place, sliding as well.
 *
 * Each item is an element with `data-sort-item={id}` inside `column`,
 * with the item handlers on it; the column gets the column handlers.
 * `styleOf` gives where an item is drawn while one is on the move. A
 * button inside the item moved by the keys takes the focus back.
 */
export function useSortableColumn<T extends { id: string }>(
  column: RefObject<HTMLElement | null>,
  items: readonly T[],
  onMove: (id: string, to: number) => void,
) {
  const press = useRef<Press | null>(null);
  /** The click that ends a drag, which must not run the item. */
  const swallowClick = useRef(false);
  const [move, setMove] = useState<SortMove | null>(null);
  /** The item moved by the keys, to take the focus back once moved. */
  const refocus = useRef<string | null>(null);
  const latestMove = useRef(onMove);
  /** `move`, for the key handler outside React. */
  const moveNow = useRef<SortMove | null>(null);
  useLayoutEffect(() => {
    latestMove.current = onMove;
    moveNow.current = move;
  });

  /** Slides the item on the move to `to`, then ends the move. */
  const settle = useCallback(
    (to: number, commit: boolean) => {
      const current = press.current;
      press.current = null;
      if (current?.dragging === true) {
        column.current?.releasePointerCapture(current.pointerId);
      }
      setMove((old) =>
        old === null ? old : { ...old, to, settling: true, commit },
      );
    },
    [column],
  );

  // Once slid into its place, the item is moved there for real: in the
  // same render the slides are taken off, so nothing jumps.
  const settling = move?.settling === true ? move : null;
  useEffect(() => {
    if (settling === null) return;
    const done = () => {
      if (settling.commit && settling.to !== settling.from) {
        latestMove.current(settling.id, settling.to);
      }
      setMove(null);
    };
    if (reducedMotion()) {
      done();
      return;
    }
    const timer = window.setTimeout(done, SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [settling]);

  // Escape slides a dragged item back.
  const dragging = move !== null && !move.settling;
  useEffect(() => {
    if (!dragging) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      swallowClick.current = true;
      const current = moveNow.current;
      if (current !== null) settle(current.from, false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dragging, settle]);

  useLayoutEffect(() => {
    const id = refocus.current;
    if (id === null) return;
    refocus.current = null;
    column.current
      ?.querySelector<HTMLElement>(
        `[data-sort-item="${CSS.escape(id)}"] button`,
      )
      ?.focus();
  }, [column, items]);

  const placeAt = (y: number, current: Press) =>
    Math.min(
      items.length - 1,
      Math.max(0, Math.floor((y - current.top) / current.height)),
    );

  const onPointerDown = (event: PointerEvent<HTMLElement>, id: string) => {
    if (event.button !== 0 || move !== null || column.current === null) {
      return;
    }
    // A click left over from a drag put back by Escape and let go away
    // from the column never came: this press is a new one.
    swallowClick.current = false;
    const first = column.current.querySelector<HTMLElement>("[data-sort-item]");
    if (first === null) return;
    const box = first.getBoundingClientRect();
    press.current = {
      id,
      from: items.findIndex((item) => item.id === id),
      pointerId: event.pointerId,
      y: event.clientY,
      top: box.top,
      height: box.height,
      dragging: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = press.current;
    if (current === null || current.pointerId !== event.pointerId) return;
    if (!current.dragging) {
      if (Math.abs(event.clientY - current.y) < DRAG_START) return;
      current.dragging = true;
      column.current?.setPointerCapture(event.pointerId);
    }
    const { from, height } = current;
    // Not past the first place or the last.
    const dy = Math.min(
      (items.length - 1 - from) * height,
      Math.max(-from * height, event.clientY - current.y),
    );
    setMove({
      id: current.id,
      from,
      to: placeAt(event.clientY, current),
      height,
      dy,
      settling: false,
      commit: false,
    });
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const current = press.current;
    if (current === null || current.pointerId !== event.pointerId) return;
    if (current.dragging) {
      swallowClick.current = true;
      settle(placeAt(event.clientY, current), true);
    } else {
      press.current = null;
    }
  };

  const onKeyDown = (event: KeyboardEvent, id: string, index: number) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const by = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (by === 0) return;
    event.preventDefault();
    const to = index + by;
    if (move !== null || to < 0 || to >= items.length) return;
    const row = (event.currentTarget as HTMLElement).getBoundingClientRect();
    refocus.current = id;
    setMove({
      id,
      from: index,
      to,
      height: row.height,
      dy: 0,
      settling: true,
      commit: true,
    });
  };

  /** Where an item is drawn while one is on the move. */
  const styleOf = (index: number): CSSProperties | undefined => {
    if (move === null) return undefined;
    const { from, to, height } = move;
    if (index === from) {
      return {
        transform: `translateY(${move.settling ? (to - from) * height : move.dy}px)`,
        // Right under the pointer while dragged; sliding once let go.
        transition: move.settling ? SLIDE : "none",
        position: "relative",
        zIndex: 1,
      };
    }
    let shift = 0;
    if (from < to && index > from && index <= to) shift = -height;
    if (from > to && index >= to && index < from) shift = height;
    return { transform: `translateY(${shift}px)`, transition: SLIDE };
  };

  return {
    move,
    dragging,
    styleOf,
    /** The handlers of the column. */
    columnHandlers: {
      onPointerMove,
      onPointerUp,
      onPointerCancel: () => {
        if (press.current?.dragging === true) settle(press.current.from, false);
        else press.current = null;
      },
      onLostPointerCapture: () => {
        if (press.current?.dragging === true) settle(press.current.from, false);
      },
      onClickCapture: (event: {
        preventDefault(): void;
        stopPropagation(): void;
      }) => {
        if (!swallowClick.current) return;
        swallowClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    },
    /** The handlers of the item `id` at `index`. */
    itemHandlers: (id: string, index: number) => ({
      onPointerDown: (event: PointerEvent<HTMLElement>) =>
        onPointerDown(event, id),
      onKeyDown: (event: KeyboardEvent) => onKeyDown(event, id, index),
    }),
  };
}
