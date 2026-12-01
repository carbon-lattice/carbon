import type { Vault } from "@carbon/core";
import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { NoteEditor } from "../../../features/editor/NoteEditor";
import { ImageView } from "../../../features/image/ImageView";
import { imageTypeOf } from "../../../features/image/image-file";
import { useNoteMode } from "../../../features/editor/header/use-note-mode";
import { OutlinePanel } from "../../../features/outline/OutlinePanel";
import {
  leaveHome,
  setStartShown,
  useHome,
  useHomeCommand,
} from "../../../features/workspace/home";
import { tabsPlacementPreference } from "../../../features/settings/tabs-placement";
import { useRandomNote } from "../../../features/random-note/use-random-note";
import { useOutline } from "../../../features/outline/use-outline";
import { useGraphView } from "../../../features/graph/use-graph-view";
import { useT } from "../../../features/i18n/i18n";
import { useWorkspaceShortcuts } from "../../../features/workspace/use-workspace-shortcuts";
import { useWorkspace } from "../../../features/workspace/workspace";
import { HistoryButtons } from "../../../features/workspace/HistoryButtons";
import { TabBar } from "../top-row/TabBar";
import { ResizeHandle } from "../panels/ResizeHandle";
import { SlidePanel } from "../panels/SlidePanel";
import { noteMinFraction, panelWidth } from "../panels/layout";
import { type RightPanel } from "../right-panel/use-panels";
import { DragStrip } from "../top-row/WindowControls";
import { GraphView } from "../graph-views";
import { RightPanelContent } from "../right-panel/RightPanelContent";
import { Watermark } from "./Watermark";
import { nameOf } from "../../../features/vault/paths";

interface NoteAreaProps {
  vault: Vault;
  /** The panel beside the note: its outline and the notes that link to it. */
  right: RightPanel;
  /**
   * What stands at the left, below the top row: the toolbar and the
   * sidebar. The top row of the first pane runs on above them, from the
   * mark in the corner.
   */
  start: ReactNode;
  /** How wide `start` is now, as a CSS length. */
  startWidth: string;
  /** How wide `start` is now, as a share of the window width. */
  startFraction: () => number;
}

/**
 * The main area of the workspace: the tabs, the note that is shown and,
 * beside it, the panels that are open: the outline of the note and its
 * backlinks, one above the other. The toolbar and the sidebar stand at the
 * left of the first pane, below its tabs.
 */
export function NoteArea({
  vault,
  right,
  start,
  startWidth,
  startFraction,
}: NoteAreaProps) {
  const workspace = useWorkspace();
  const t = useT();
  useWorkspaceShortcuts();
  useRandomNote(vault);
  const noteMode = useNoteMode();
  const tabsPlacement = tabsPlacementPreference.use();
  const outline = useOutline();
  const graph = useGraphView();
  useHomeCommand();
  const home = useHome();
  const { path, open } = workspace;
  const { close: closeGraph } = graph;
  // The start page takes the place of the graph too.
  const [homeBefore, setHomeBefore] = useState(home);
  if (homeBefore !== home) {
    setHomeBefore(home);
    if (home && graph.open) closeGraph();
  }
  // A note opened from anywhere, the graph or the sidebar, takes the
  // place of the graph.
  const [graphFor, setGraphFor] = useState(path);
  if (graphFor !== path) {
    setGraphFor(path);
    if (graph.open) closeGraph();
  }
  const openFromGraph = useCallback(
    (note: string, newTab: boolean) => {
      open(note, { target: newTab ? "newTab" : "here" });
      closeGraph();
    },
    [open, closeGraph],
  );
  /** The edge of the right panel is being dragged: it does not glide. */
  const [resizingRight, setResizingRight] = useState(false);
  /**
   * How wide the right panel is open: as wide as it was made, but never
   * over what stands at the left, with the narrowest notes between, such
   * as the sidebar opened wide while it was shut, or a window made
   * narrower.
   */
  const rightWidth = panelWidth(right.width.fraction, startWidth);
  const rightRoom = useCallback(
    () => 1 - startFraction() - noteMinFraction(),
    [startFraction],
  );

  const rightPanel = (
    // The handle beside the panel, not in it, which would cut it.
    <div className="relative flex h-full shrink-0">
      {right.open && (
        <ResizeHandle
          side="right"
          label={t("shell.resizeRightPanel")}
          fraction={right.width.fraction}
          usual={right.width.usual}
          onResize={right.width.resize}
          onNudge={right.width.nudge}
          onClose={right.close}
          room={rightRoom}
          onDragging={setResizingRight}
        />
      )}
      <SlidePanel
        open={right.open}
        side="right"
        // As the sidebar: at its narrowest its edge meets the buttons in
        // the corner above it.
        width={rightWidth}
        animate={!resizingRight}
        keepMounted={false}
      >
        <RightPanelContent
          vault={vault}
          path={path}
          view={right.view}
          onShow={right.show}
          outline={
            <OutlinePanel
              headings={outline.headings}
              current={outline.current}
              onReveal={outline.reveal}
            />
          }
        />
      </SlidePanel>
    </div>
  );

  // No note open, the start page or the graph shown: one column, the
  // watermark or the graph in place of the notes. Their tabs stay.
  const panes = path === null || graph.open || home ? [] : workspace.panes;
  // The start page is on the screen: the button of the toolbar shows it
  // pressed, also with the last tab closed.
  const startShown = panes.length === 0 && !graph.open;
  useEffect(() => setStartShown(startShown), [startShown]);
  // The graph opened takes the place of the start page.
  useEffect(() => {
    if (graph.open) leaveHome();
  }, [graph.open]);
  const split = panes.length > 1;
  const last = panes.length - 1;

  /**
   * A column of the note area: its top row and below it its note. The
   * first holds the sidebar too, at the same place whether a note is open
   * or not, so it keeps its state.
   */
  const column = (
    key: number,
    index: number,
    header: ReactNode,
    body: ReactNode,
  ) => (
    <div
      // The first by its place: the sidebar in it stays mounted.
      key={index === 0 ? "first" : key}
      className={`flex min-w-0 flex-col ${
        index > 0 ? "border-l border-line" : ""
      } ${
        split
          ? "transition-[flex-basis] duration-(--cb-slide-duration) ease-(--cb-slide-ease) motion-reduce:transition-none"
          : ""
      }`}
      // The first column holds the sidebar too: it starts as wide as that,
      // and the room left is shared alike, so the notes of the panes are as
      // wide as each other.
      style={{ flex: index === 0 ? `1 1 ${startWidth}` : "1 1 0" }}
    >
      {header}
      {index === 0 ? (
        <div className="flex min-h-0 flex-1">
          {start}
          {body}
        </div>
      ) : (
        body
      )}
    </div>
  );

  // In the place of the watermark, so the sidebar in it keeps its state.
  const graphColumn = graph.open
    ? column(
        0,
        0,
        <TabBar
          tabs={[{ id: 0, label: t("graph.title"), title: t("graph.title") }]}
          activeId={0}
          onActivate={() => {}}
          onClose={closeGraph}
          leaveRoomStart
          leaveRoom
        />,
        <section
          aria-label={t("graph.title")}
          className="min-h-0 min-w-0 flex-1"
        >
          <Suspense fallback={null}>
            <GraphView
              vault={vault}
              current={path}
              onOpen={openFromGraph}
              onClose={closeGraph}
            />
          </Suspense>
        </section>,
      )
    : null;

  return (
    <div
      className="flex min-h-0 flex-1"
      // What the right panel covers of the window buttons above it: the
      // top rows of the notes leave room for the rest (WINDOW_CONTROLS_ROOM).
      style={
        {
          "--cb-right-panel-cover": right.open ? rightWidth : "0px",
        } as CSSProperties
      }
    >
      {panes.length === 0
        ? graph.open
          ? graphColumn
          : column(
              0,
              0,
              <DragStrip room roomStart />,
              <div className="min-w-0 flex-1">
                <Watermark label={t("shell.noNoteOpen")} />
              </div>,
            )
        : panes.map((pane, index) => {
            const active = index === workspace.activePane;
            // "Close tab" in the menu of the note: the tab it is open in.
            const closeTabOf = (id: number | null) =>
              id === null ? undefined : () => workspace.closeTab(id);
            const history = (
              <HistoryButtons
                canGoBack={pane.canGoBack}
                canGoForward={pane.canGoForward}
                onBack={workspace.back}
                onForward={workspace.forward}
              />
            );
            // The pane the user works in is the one keys and the rest
            // of the app act on: its tabs or its note pressed, not the
            // sidebar. On the press, before the click, so back and
            // forward act on it.
            const focus = {
              onMouseDownCapture: () => workspace.focusPane(index),
              onFocusCapture: () => workspace.focusPane(index),
            };
            const body = (
              <section
                aria-label={
                  split ? t("shell.pane", { number: index + 1 }) : undefined
                }
                className="flex min-h-0 min-w-0 flex-1 flex-col"
                {...focus}
              >
                {pane.path !== null && imageTypeOf(pane.path) !== null && (
                  <div className="min-h-0 flex-1">
                    <ImageView
                      key={pane.path}
                      vault={vault}
                      path={pane.path}
                      history={history}
                    />
                  </div>
                )}
                {pane.path !== null && imageTypeOf(pane.path) === null && (
                  <div className="min-h-0 flex-1">
                    <NoteEditor
                      key={pane.path}
                      vault={vault}
                      path={pane.path}
                      history={history}
                      mode={noteMode.mode}
                      onModeChange={noteMode.setMode}
                      // One outline: of the note in the active pane.
                      outline={active ? outline.link : undefined}
                      active={active}
                      onCloseTab={closeTabOf(pane.activeTabId)}
                    />
                  </div>
                )}
              </section>
            );
            return column(
              pane.id,
              index,
              // With two panes, the one not worked in is dimmed.
              <div
                className={split && !active ? "opacity-60" : undefined}
                {...focus}
              >
                {tabsPlacement === "top" ? (
                  <TabBar
                    tabs={pane.tabs.map((tab) => ({
                      id: tab.id,
                      label: nameOf(tab.path).replace(/\.md$/i, ""),
                      title: tab.path,
                    }))}
                    activeId={pane.activeTabId}
                    onActivate={workspace.activateTab}
                    onClose={workspace.closeTab}
                    // The first bar starts at the left edge, under the mark.
                    leaveRoomStart={index === 0}
                    // The right end of the top row holds the window buttons:
                    // what the right panel does not cover of them.
                    leaveRoom={index === last}
                  />
                ) : (
                  // The tabs are in the sidebar (`TabsPanel`): the row
                  // stays, to drag the window by and for its buttons.
                  <DragStrip room={index === last} roomStart={index === 0} />
                )}
              </div>,
              body,
            );
          })}
      {rightPanel}
    </div>
  );
}
