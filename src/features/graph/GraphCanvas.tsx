import type { NotePath } from "@carbon-lattice/core";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useT } from "../i18n/i18n";
import { canvasRenderer } from "./canvas-renderer";
import {
  cameraToFit,
  LABEL_NODE_PIXELS,
  NODE_RADIUS,
  readGraphColors,
  type Camera,
  type GraphRenderer,
  type GraphRendererFactory,
} from "./graph-renderer";
import {
  groupNotes,
  PLAIN,
  type ColorBy,
  type GraphDisplay,
  type Groups,
} from "./node-style";
import { GraphLegend } from "./GraphLegend";
import { NodeGrid } from "./picking";
import { sigmaRenderer } from "./sigma-renderer";
import { type GraphDataState } from "./use-graph-data";
import {
  indexGraph,
  useGraphLayout,
  type IndexedGraph,
} from "./use-graph-layout";
import { log } from "../log/log";
import { highlightOf, linksOf, nodeStyleOf } from "./graph-highlight";
import { useGraphPointer, type GraphRefs } from "./use-graph-pointer";

/**
 * The renderer of the graph: sigma.js (ADR-030); Canvas 2D takes over
 * where WebGL 2 is missing.
 */
const RENDERERS: readonly GraphRendererFactory[] = [
  sigmaRenderer,
  canvasRenderer,
];

interface GraphCanvasProps {
  data: GraphDataState;
  /** Under which the layout is kept: a graph opened again starts there. */
  layoutKey: string;
  /**
   * What the camera is fitted to, such as the note of a local graph: in
   * the same view the camera stays where it is as notes change or the
   * settings filter them; another view is fitted. `layoutKey` if not
   * given.
   */
  viewKey?: string;
  /** The note of the active pane, drawn apart from the others. */
  current: NotePath | null;
  /** Opens a note: in a new tab with Ctrl or Cmd held. */
  onOpen(path: NotePath, newTab: boolean): void;
  /** Escape was pressed in it. */
  onClose?(): void;
  /** Titles show once a note is this wide on screen, in CSS pixels. */
  labelPixels?: number;
  /**
   * How much of the shorter side of the view the graph takes up when it
   * is fitted: less leaves titles at its edge room.
   */
  fill?: number;
  /** For screen readers: what it is and how to use it. */
  label: string;
  /** What it says when the graph has no notes. */
  emptyText: string;
  /** How notes are sized and colored (C-507); all alike by default. */
  display?: GraphDisplay;
  /** Controls drawn over it, such as the depth of a local graph. */
  children?: ReactNode;
}

/**
 * Draws a graph of notes (C-503, C-504), laid out by a force layout in a
 * worker that settles in view. Drag to move, wheel to zoom, click a note
 * to open it.
 */
export function GraphCanvas({
  data,
  layoutKey,
  viewKey = layoutKey,
  current,
  onOpen,
  onClose,
  labelPixels = LABEL_NODE_PIXELS,
  fill = 0.9,
  label,
  emptyText,
  display = PLAIN,
  children,
}: GraphCanvasProps) {
  const t = useT();
  const graph = useMemo(
    () => (data.status === "ready" ? indexGraph(data.graph) : null),
    [data],
  );
  const { positions, settled } = useGraphLayout(layoutKey, graph);
  const hasPositions = positions !== null;

  const stage = useRef<HTMLDivElement>(null);
  const renderer = useRef<GraphRenderer | null>(null);
  const camera = useRef<Camera>({ x: 0, y: 0, scale: 1 });
  /** The scale that shows the whole graph: zoom limits are relative to it. */
  const fitScale = useRef(1);
  /**
   * The camera follows the layout as it spreads: from when a view is
   * fitted until the layout first settles, or the user moves the camera.
   * After that, notes that come and go do not move it.
   */
  const following = useRef(true);
  /** The view the camera was last fitted or moved in. */
  const viewFor = useRef<string | null>(null);
  const grid = useRef<NodeGrid | null>(null);
  const latest = useRef<Float32Array | null>(null);
  /** The note under the pointer, by index, with the graph it is of. */
  const [hover, setHover] = useState<{
    graph: IndexedGraph;
    node: number;
  } | null>(null);
  const hovered = hover !== null && hover.graph === graph ? hover.node : null;
  /** The links of each note, by their index in `graph.edges` / 2. */
  const links = useMemo(
    () => (graph === null ? null : linksOf(graph)),
    [graph],
  );

  // The groups that get a color keep it while they stay among the
  // largest, as filters come and go: a color follows its group.
  const [slots, setSlots] = useState<{
    graph: IndexedGraph | null;
    colorBy: ColorBy;
    groups: Groups | null;
  }>({ graph: null, colorBy: "none", groups: null });
  if (slots.graph !== graph || slots.colorBy !== display.colorBy) {
    const kept = slots.colorBy === display.colorBy ? slots.groups : null;
    setSlots({
      graph,
      colorBy: display.colorBy,
      groups:
        graph === null || display.colorBy === "none"
          ? null
          : groupNotes(graph, display.colorBy, kept),
    });
  }
  const groups = slots.graph === graph ? slots.groups : null;
  const style = useMemo(
    () =>
      graph === null || links === null
        ? null
        : nodeStyleOf(graph, links, groups, display.sizeByLinks),
    [graph, links, groups, display.sizeByLinks],
  );
  /** The style, for the pointer to pick big notes by their edge. */
  const styleRef = useRef(style);
  /** The group under the pointer in the legend, by slot. */
  const [legendHover, setLegendHover] = useState<number | null>(null);

  // Before the renderer is made: it starts from these positions.
  useEffect(() => {
    latest.current = positions;
    if (positions === null) return;
    grid.current = new NodeGrid(positions, NODE_RADIUS * 8);
    const shown = renderer.current;
    if (shown === null) return;
    shown.setPositions(positions);
    const container = stage.current;
    if (following.current && container !== null) {
      const fitted = cameraToFit(
        positions,
        container.clientWidth,
        container.clientHeight,
        fill,
      );
      camera.current = fitted;
      fitScale.current = fitted.scale;
      shown.setCamera(fitted);
    }
  }, [positions, fill]);

  // Once the layout has settled, the view is laid out: what comes later,
  // such as other filters, leaves the camera where it is.
  const settledRef = useRef(settled);
  useEffect(() => {
    settledRef.current = settled;
    if (settled) following.current = false;
  }, [settled]);

  // One renderer per graph, made with its first positions.
  useEffect(() => {
    const container = stage.current;
    const first = latest.current;
    if (container === null || graph === null || first === null) return;
    // The same view, with notes changed or filtered: the camera stays.
    // Another view, or the first graph of one, is fitted.
    if (viewFor.current !== viewKey) {
      const fitted = cameraToFit(
        first,
        container.clientWidth,
        container.clientHeight,
        fill,
      );
      camera.current = fitted;
      fitScale.current = fitted.scale;
      // A layout kept from before is settled already: nothing to follow.
      following.current = !settledRef.current;
    }
    viewFor.current = viewKey;
    const fitted = camera.current;
    const colors = readGraphColors(document.documentElement);
    let made: GraphRenderer | null = null;
    for (const create of RENDERERS) {
      try {
        made = create(container, graph, first, fitted, colors, labelPixels);
        break;
      } catch (error) {
        container.replaceChildren();
        log.warn("A graph renderer could not start", error);
      }
    }
    renderer.current = made;
    const resize = new ResizeObserver(() => made?.resize());
    resize.observe(container);
    // The theme can change while the graph is open.
    const recolor = () =>
      made?.setColors(readGraphColors(document.documentElement));
    const themes = new MutationObserver(recolor);
    themes.observe(document.documentElement, { attributes: true });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", recolor);
    return () => {
      resize.disconnect();
      themes.disconnect();
      scheme.removeEventListener("change", recolor);
      made?.destroy();
      renderer.current = null;
      container.replaceChildren();
    };
  }, [graph, hasPositions, labelPixels, fill, viewKey]);

  useEffect(() => {
    const index = current === null ? undefined : graph?.indexOf.get(current);
    renderer.current?.setCurrent(index ?? null);
  }, [current, graph, hasPositions]);

  useEffect(() => {
    styleRef.current = style;
    renderer.current?.setStyle(style);
  }, [style, hasPositions]);

  // The note under the pointer, its neighbors and its links stand out; or
  // the notes of the group under the pointer in the legend.
  useEffect(() => {
    if (graph === null || links === null) return;
    renderer.current?.setHighlight(
      highlightOf(graph, links, hovered, legendHover, groups),
    );
  }, [graph, links, hovered, legendHover, groups, hasPositions]);

  // The refs together, made once: the pointer listeners stay attached.
  const refs = useMemo<GraphRefs>(
    () => ({ camera, fitScale, following, renderer, grid, style: styleRef }),
    [],
  );
  useGraphPointer(stage, graph, refs, onOpen, setHover);

  // Escape closes the graph wherever the focus is inside it.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape" || onClose === undefined) return;
    event.preventDefault();
    onClose();
  };

  const empty = data.status === "ready" && data.graph.nodes.length === 0;
  return (
    <div
      // On the background of what holds it: the note area or a panel.
      className="relative h-full w-full overflow-hidden"
      onKeyDown={onKeyDown}
    >
      <div
        ref={stage}
        tabIndex={0}
        role="application"
        aria-label={label}
        aria-busy={!settled}
        className="absolute inset-0 touch-none outline-none select-none"
      />
      {/* The renderer shows the title by the note; this says it aloud. */}
      <div className="sr-only" aria-live="polite" data-hovered>
        {hovered !== null && graph !== null ? graph.titles[hovered] : ""}
      </div>
      {/* Its first line level with the middle of the settings button. */}
      <div className="pointer-events-none absolute top-3 left-4 flex flex-col gap-1 py-1.5 text-small whitespace-nowrap text-faint">
        {data.status === "loading" && <p>{t("graph.loading")}</p>}
        {data.status === "error" && (
          <p className="text-danger">
            {t("graph.failed", { reason: data.message })}
          </p>
        )}
        {empty && <p>{emptyText}</p>}
        {data.status === "ready" && data.partial && <p>{t("graph.partial")}</p>}
        {data.status === "ready" && !empty && (
          <p>
            {t("graph.count", { count: data.graph.nodes.length })}
            {!settled && ` · ${t("graph.settling")}`}
          </p>
        )}
      </div>
      {groups !== null && groups.legend.length > 0 && (
        <GraphLegend
          groups={groups}
          onHover={setLegendHover}
          other={t("graph.otherGroup")}
          label={t("graph.legend")}
        />
      )}
      {children}
    </div>
  );
}
