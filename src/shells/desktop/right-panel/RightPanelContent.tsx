import type { Vault } from "@carbon-lattice/core";
import {
  Suspense,
  useCallback,
  type CSSProperties,
  type ReactNode,
} from "react";
import { BacklinksPanel } from "../../../features/backlinks/BacklinksPanel";
import { useBacklinks } from "../../../features/backlinks/use-backlinks";
import { UnlinkedMentionsPanel } from "../../../features/backlinks/UnlinkedMentionsPanel";
import { useUnlinkedMentions } from "../../../features/backlinks/use-unlinked-mentions";
import { useT } from "../../../features/i18n/i18n";
import { useWorkspace } from "../../../features/workspace/workspace";
import { ViewTabs } from "./ViewTabs";
import { WINDOW_CONTROLS_ROOM } from "../panels/layout";
import { type RightPanelView } from "./use-panels";
import { useSidePanel } from "./use-side-panel";
import {
  BacklinksIcon,
  GraphIcon,
  OutlineIcon,
  VersionsIcon,
} from "../../../ui/icons";
import { HistoryPanel } from "../../../features/history/HistoryPanel";
import { historyEnabledPreference } from "../../../features/history/history-options";
import { graphEnabledPreference } from "../../../features/graph/graph-options";
import { LocalGraphView } from "../graph-views";

interface RightPanelProps {
  vault: Vault;
  /** The note it is about; `null` while none is open: it is empty then. */
  path: string | null;
  view: RightPanelView;
  onShow: (view: RightPanelView) => void;
  /** The outline of the note, which the note area keeps up to date. */
  outline: ReactNode;
}

/**
 * The panel at the right of the note: empty while no note is open. The
 * history of versions and the local graph are left out while their
 * module is off; the panel then shows the outline in their place.
 */
export function RightPanelContent(shown: RightPanelProps) {
  const history = historyEnabledPreference.use();
  const graph = graphEnabledPreference.use();
  const props =
    (!history && shown.view === "history") || (!graph && shown.view === "graph")
      ? { ...shown, view: "outline" as const }
      : shown;
  return props.path === null ? (
    <RightPanelFrame {...props} backlinks={null}>
      {null}
    </RightPanelFrame>
  ) : (
    <RightPanelForNote {...props} path={props.path} />
  );
}

function RightPanelForNote(props: RightPanelProps & { path: string }) {
  const { vault, path, view, outline } = props;
  const backlinks = useBacklinks(vault, path);
  return (
    <RightPanelFrame
      {...props}
      backlinks={
        backlinks.status === "ready" ? backlinks.backlinks.length : null
      }
    >
      {view === "outline" ? (
        outline
      ) : view === "graph" ? (
        <LocalGraphHost vault={vault} path={path} />
      ) : view === "history" ? (
        <HistoryPanel vault={vault} path={path} />
      ) : (
        <BacklinksView vault={vault} path={path} backlinks={backlinks} />
      )}
    </RightPanelFrame>
  );
}

/**
 * The right panel laid out as the left one: an empty top row, which drags
 * the window and leaves its buttons room, the tabs of what it can show,
 * and what it shows. The line at its edge starts below the top row, so the
 * row runs on from the one beside it.
 */
function RightPanelFrame({
  view,
  onShow,
  backlinks,
  children,
}: RightPanelProps & {
  /** How many notes link to the note, shown on its tab; `null` if unknown. */
  backlinks: number | null;
  children: ReactNode;
}) {
  const t = useT();
  const history = historyEnabledPreference.use();
  const graph = graphEnabledPreference.use();
  return (
    <aside
      aria-label={t("shell.rightPanel")}
      className="flex h-full flex-col bg-panel"
      // Its own top row leaves the window buttons all their room.
      style={{ "--cb-right-panel-cover": "0px" } as CSSProperties}
    >
      {/* Runs on into the top row beside it, with no line between. */}
      <div
        data-tauri-drag-region
        className={`h-bar shrink-0 border-b border-line ${WINDOW_CONTROLS_ROOM}`}
      />
      <div className="flex min-h-0 flex-1 flex-col border-l border-line">
        <ViewTabs
          label={t("shell.rightPanelViews")}
          views={[
            {
              view: "outline",
              label: t("shell.outline"),
              icon: OutlineIcon,
            },
            {
              view: "backlinks",
              label: t("shell.backlinks"),
              icon: BacklinksIcon,
              count: backlinks,
            },
            ...(graph
              ? [
                  {
                    view: "graph" as const,
                    label: t("shell.graph"),
                    icon: GraphIcon,
                  },
                ]
              : []),
            ...(history
              ? [
                  {
                    view: "history" as const,
                    label: t("shell.history"),
                    icon: VersionsIcon,
                  },
                ]
              : []),
          ]}
          current={view}
          onShow={onShow}
        />
        <div
          role="tabpanel"
          // The graph fills the panel and moves within it: no scrolling.
          // The history scrolls its list, below the button that stays.
          className={`min-h-0 flex-1 ${
            view === "graph" || view === "history"
              ? "overflow-hidden"
              : "overflow-auto"
          }`}
        >
          {children}
        </div>
      </div>
    </aside>
  );
}

function BacklinksView({
  vault,
  path,
  backlinks,
}: {
  vault: Vault;
  path: string;
  backlinks: ReturnType<typeof useBacklinks>;
}) {
  const mentionsPanel = useSidePanel("carbon.desktop.unlinkedMentions");
  const mentions = useUnlinkedMentions(vault, path, mentionsPanel.open);
  const { open } = useWorkspace();
  return (
    <>
      <BacklinksPanel
        state={backlinks}
        onOpen={(note, at) => open(note, { at })}
      />
      <UnlinkedMentionsPanel
        mentions={mentions}
        open={mentionsPanel.open}
        onToggle={mentionsPanel.toggle}
        onOpen={(note, at) => open(note, { at })}
      />
    </>
  );
}

/**
 * The graph around the note (C-504). A click opens a note in the tab, and
 * the graph then follows it; with Ctrl or Cmd, in a new tab.
 */
function LocalGraphHost({ vault, path }: { vault: Vault; path: string }) {
  const { open } = useWorkspace();
  const onOpen = useCallback(
    (note: string, newTab: boolean) =>
      open(note, { target: newTab ? "newTab" : "here" }),
    [open],
  );
  return (
    <Suspense fallback={null}>
      <LocalGraphView vault={vault} path={path} onOpen={onOpen} />
    </Suspense>
  );
}
