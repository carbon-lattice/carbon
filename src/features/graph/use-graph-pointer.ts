import { useEffect, type RefObject } from "react";
import type { NotePath } from "@carbon-lattice/core";
import { CameraMotion } from "./camera-motion";
import {
  MIN_NODE_PIXELS,
  NODE_RADIUS,
  type Camera,
  type GraphRenderer,
  type NodeStyle,
} from "./graph-renderer";
import { MAX_NODE_SIZE } from "./node-style";
import type { NodeGrid } from "./picking";
import type { IndexedGraph } from "./use-graph-layout";

/** How far out the camera zooms, as a scale of the fitted graph. */
export const MIN_ZOOM = 0.2;
/**
 * How far in, in CSS pixels per unit of the layout: a note is then 32
 * pixels wide, and a small graph is not blown up past that.
 */
export const MAX_SCALE = 8;
/** A press that moves less than this, in pixels, is a click, not a drag. */
const CLICK_SLOP = 4;
/** How far from a note the pointer still picks it, in pixels. */
const PICK_PIXELS = 8;
/** The last moments of a drag that set the speed of a fling, in ms. */
const FLING_MS = 80;

/** What the pointer reads and moves of the canvas, kept in refs. */
export interface GraphRefs {
  camera: RefObject<Camera>;
  /** The scale that shows the whole graph: zoom limits are relative to it. */
  fitScale: RefObject<number>;
  /** Whether the camera still follows the layout as it spreads. */
  following: RefObject<boolean>;
  renderer: RefObject<GraphRenderer | null>;
  grid: RefObject<NodeGrid | null>;
  /** The style, for the pointer to pick big notes by their edge. */
  style: RefObject<NodeStyle | null>;
}

/**
 * The pointer, the wheel and the keys over a graph: drag to move, wheel
 * to zoom, click to open, hover to highlight (`setHover`). The camera
 * eases as it zooms and pans, and glides on after a fling.
 */
export function useGraphPointer(
  stage: RefObject<HTMLDivElement | null>,
  graph: IndexedGraph | null,
  refs: GraphRefs,
  onOpen: (path: NotePath, newTab: boolean) => void,
  setHover: (hover: { graph: IndexedGraph; node: number } | null) => void,
): void {
  useEffect(() => {
    const container = stage.current;
    if (container === null || graph === null) return;
    let press: {
      x: number;
      y: number;
      camera: Camera;
      dragged: boolean;
      /** Where the pointer was lately, for the speed of a fling. */
      trail: { x: number; y: number; time: number }[];
    } | null = null;
    /** Where the pointer is over the view, or `null` outside it. */
    let pointer: { x: number; y: number } | null = null;
    /** The note under the pointer as last told to React. */
    let hoverIndex: number | null = null;
    let pickFrame = 0;

    const point = (event: { clientX: number; clientY: number }) => {
      const box = container.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    /** The note under a point of the view, by index, or `null`. */
    const pick = (x: number, y: number) => {
      const { x: cx, y: cy, scale } = refs.camera.current;
      const worldX = cx + (x - container.clientWidth / 2) / scale;
      const worldY = cy + (y - container.clientHeight / 2) / scale;
      const sizes = refs.style.current?.sizes;
      const smallest = MIN_NODE_PIXELS / scale;
      const radiusOf = (i: number) =>
        Math.max(NODE_RADIUS * (sizes?.[i] ?? 1), smallest);
      const pad = PICK_PIXELS / scale;
      const reach = Math.max(NODE_RADIUS * MAX_NODE_SIZE, smallest) + pad;
      return (
        refs.grid.current?.nearest(worldX, worldY, reach, pad, radiusOf) ?? null
      );
    };
    const setHovered = (index: number | null) => {
      if (index === hoverIndex) return;
      hoverIndex = index;
      container.style.cursor = index === null ? "" : "pointer";
      setHover(index === null ? null : { graph, node: index });
    };
    // Once a frame at most: a mouse can report far more often than that.
    const pickSoon = () => {
      if (pickFrame !== 0) return;
      pickFrame = requestAnimationFrame(() => {
        pickFrame = 0;
        if (press?.dragged === true) return;
        setHovered(pointer === null ? null : pick(pointer.x, pointer.y));
      });
    };

    const motion = new CameraMotion({
      get: () => refs.camera.current,
      apply: (next) => {
        refs.camera.current = next;
        refs.following.current = false;
        refs.renderer.current?.setCamera(next);
      },
      view: () => ({
        width: container.clientWidth,
        height: container.clientHeight,
      }),
      limits: () => ({
        min: Math.min(refs.fitScale.current * MIN_ZOOM, MAX_SCALE),
        max: MAX_SCALE,
      }),
      // Notes move under a still pointer as the camera moves.
      onFrame: pickSoon,
    });

    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      motion.stop();
      const at = point(event);
      press = {
        ...at,
        camera: refs.camera.current,
        dragged: false,
        trail: [{ ...at, time: event.timeStamp }],
      };
      container.setPointerCapture(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      const at = point(event);
      pointer = at;
      if (press === null) {
        pickSoon();
        return;
      }
      press.trail.push({ ...at, time: event.timeStamp });
      while (
        press.trail.length > 2 &&
        event.timeStamp - press.trail[0].time > FLING_MS
      ) {
        press.trail.shift();
      }
      const dx = at.x - press.x;
      const dy = at.y - press.y;
      if (!press.dragged && Math.hypot(dx, dy) < CLICK_SLOP) return;
      if (!press.dragged) {
        press.dragged = true;
        setHovered(null);
        container.style.cursor = "grabbing";
      }
      const { scale } = press.camera;
      motion.jumpTo({
        ...press.camera,
        x: press.camera.x - dx / scale,
        y: press.camera.y - dy / scale,
      });
    };
    const up = (event: PointerEvent) => {
      if (press === null) return;
      const { dragged, trail } = press;
      press = null;
      container.style.cursor = "";
      if (dragged) {
        // The speed of the last moments of the drag carries it on; a
        // pointer held still before it was let go does not.
        const first = trail[0];
        const last = trail[trail.length - 1];
        const time = last.time - first.time;
        if (time > 0 && event.timeStamp - last.time < FLING_MS / 2) {
          motion.glide((last.x - first.x) / time, (last.y - first.y) / time);
        }
        pickSoon();
        return;
      }
      const at = point(event);
      const index = pick(at.x, at.y);
      if (index !== null)
        onOpen(graph.paths[index], event.ctrlKey || event.metaKey);
    };
    const leave = () => {
      pointer = null;
      setHovered(null);
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const at = point(event);
      // Pixels for a mouse, lines for some, pages rarely.
      const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? 400 : 1);
      motion.zoomAt(at.x, at.y, Math.exp(-delta / 400));
    };
    const key = (event: KeyboardEvent) => {
      const middleX = container.clientWidth / 2;
      const middleY = container.clientHeight / 2;
      const step = 80 / refs.camera.current.scale;
      switch (event.key) {
        case "+":
        case "=":
          motion.zoomAt(middleX, middleY, 1.4);
          break;
        case "-":
          motion.zoomAt(middleX, middleY, 1 / 1.4);
          break;
        case "ArrowLeft":
          motion.panBy(-step, 0);
          break;
        case "ArrowRight":
          motion.panBy(step, 0);
          break;
        case "ArrowUp":
          motion.panBy(0, -step);
          break;
        case "ArrowDown":
          motion.panBy(0, step);
          break;
        default:
          return;
      }
      event.preventDefault();
    };

    // A press on the graph starts no selection: the stage is `select-none`,
    // yet WebKit starts one from the nearest text it can select, the note
    // beside the panel, and drags it along with the pointer. The press does
    // not focus the stage either then, so it is focused here, for the keys.
    const noSelect = (event: MouseEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      container.focus({ preventScroll: true });
    };
    container.addEventListener("mousedown", noSelect);
    container.addEventListener("pointerdown", down);
    container.addEventListener("pointermove", move);
    container.addEventListener("pointerup", up);
    container.addEventListener("pointercancel", up);
    container.addEventListener("pointerleave", leave);
    container.addEventListener("wheel", wheel, { passive: false });
    container.addEventListener("keydown", key);
    return () => {
      motion.stop();
      cancelAnimationFrame(pickFrame);
      container.removeEventListener("mousedown", noSelect);
      container.removeEventListener("pointerdown", down);
      container.removeEventListener("pointermove", move);
      container.removeEventListener("pointerup", up);
      container.removeEventListener("pointercancel", up);
      container.removeEventListener("pointerleave", leave);
      container.removeEventListener("wheel", wheel);
      container.removeEventListener("keydown", key);
    };
  }, [stage, graph, refs, onOpen, setHover]);
}
