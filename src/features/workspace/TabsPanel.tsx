import { useT } from "../i18n/i18n";
import { Tooltip } from "../ui/Tooltip";
import { entryLabel, placeOf } from "../vault/place";
import { useWorkspace, type PaneInfo } from "./workspace";

/**
 * The tabs of the open notes as a list in the sidebar, one under another,
 * as in a browser with vertical tabs. With several panes, the tabs of each
 * under its name. A click shows a tab, the middle button or its cross
 * closes it; the tab shown in the pane worked in is marked.
 */
export function TabsPanel() {
  const t = useT();
  const { panes, activePane, activateTab, closeTab } = useWorkspace();
  if (panes.every((pane) => pane.tabs.length === 0)) {
    return (
      <p className="px-3 py-4 text-center text-faint">
        {t("shell.noNoteOpen")}
      </p>
    );
  }
  const split = panes.length > 1;
  return (
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-label={t("tabs.openNotes")}
      className="flex h-full min-h-0 flex-col gap-0.5 overflow-auto p-2"
    >
      {panes.map((pane, index) => (
        <PaneTabs
          key={pane.id}
          pane={pane}
          title={split ? t("shell.pane", { number: index + 1 }) : null}
          active={index === activePane}
          onActivate={activateTab}
          onClose={closeTab}
        />
      ))}
    </div>
  );
}

function PaneTabs({
  pane,
  title,
  active,
  onActivate,
  onClose,
}: {
  pane: PaneInfo;
  /** The name of the pane, with several of them. */
  title: string | null;
  /** The pane the user works in. */
  active: boolean;
  onActivate: (id: number) => void;
  onClose: (id: number) => void;
}) {
  const t = useT();
  return (
    <>
      {title !== null && (
        <p className="px-2 pt-2 pb-1 text-small text-faint first:pt-0">
          {title}
        </p>
      )}
      {pane.tabs.map((tab) => {
        const shown = tab.id === pane.activeTabId;
        const label = entryLabel(tab.path);
        return (
          <div
            key={tab.id}
            // The tab shown in the pane worked in in the accent, the one
            // shown in another pane quieter.
            className={`group flex cursor-default items-center gap-1 rounded-md py-1 pr-1 pl-2 select-none ${
              shown && active
                ? "bg-selected text-fg"
                : shown
                  ? "bg-raise text-fg"
                  : "text-muted hover:bg-raise hover:text-fg"
            }`}
            onClick={() => onActivate(tab.id)}
            // The middle button closes a tab, as in a browser.
            onAuxClick={(event) => {
              if (event.button !== 1) return;
              event.preventDefault();
              onClose(tab.id);
            }}
          >
            <Tooltip label={tab.path}>
              <button
                type="button"
                role="tab"
                aria-selected={shown}
                className="min-w-0 flex-1 text-left outline-none focus-visible:underline"
              >
                <span className="block truncate">{label}</span>
                <span className="block truncate text-small text-faint">
                  {placeOf(tab.path, t)}
                </span>
              </button>
            </Tooltip>
            <button
              type="button"
              aria-label={t("tabs.close", { name: label })}
              // Always there on the tab shown; on the others while the
              // mouse is over them or it has the focus.
              className={`flex size-6 shrink-0 items-center justify-center rounded-sm text-faint outline-none group-hover:opacity-100 hover:bg-line-strong/50 hover:text-fg focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-line-strong ${
                shown ? "" : "opacity-0"
              }`}
              onClick={(event) => {
                event.stopPropagation();
                onClose(tab.id);
              }}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </button>
          </div>
        );
      })}
    </>
  );
}
