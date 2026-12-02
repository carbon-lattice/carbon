import { useT } from "../i18n/i18n";
import { Tooltip } from "../ui/Tooltip";
import { entryLabel, placeOf } from "../vault/place";
import { useWorkspace } from "./workspace";

/**
 * The tabs of the open notes as a list in the sidebar, one under another,
 * as in a browser with vertical tabs; a split tab tells how many panes
 * it has. A click shows a tab, the middle button or its cross closes it;
 * the tab shown is marked.
 */
export function TabsPanel() {
  const t = useT();
  const { tabs, activeTabId, activateTab, closeTab } = useWorkspace();
  if (tabs.length === 0) {
    return (
      <p className="px-3 py-4 text-center text-faint">
        {t("shell.noNoteOpen")}
      </p>
    );
  }
  return (
    <div
      role="tablist"
      aria-orientation="vertical"
      aria-label={t("tabs.openNotes")}
      className="flex h-full min-h-0 flex-col gap-0.5 overflow-auto p-2"
    >
      {tabs.map((tab) => {
        const shown = tab.id === activeTabId;
        const label = entryLabel(tab.path);
        const onClose = () => closeTab(tab.id);
        return (
          <div
            key={tab.id}
            className={`group flex cursor-default items-center gap-1 rounded-md py-1 pr-1 pl-2 select-none ${
              shown
                ? "bg-selected text-fg"
                : "text-muted hover:bg-raise hover:text-fg"
            }`}
            onClick={() => activateTab(tab.id)}
            // The middle button closes a tab, as in a browser.
            onAuxClick={(event) => {
              if (event.button !== 1) return;
              event.preventDefault();
              onClose();
            }}
          >
            <Tooltip label={tab.notes.join(" · ")}>
              <button
                type="button"
                role="tab"
                aria-selected={shown}
                className="min-w-0 flex-1 text-left outline-none focus-visible:underline"
              >
                <span className="flex items-center gap-1.5">
                  <span className="truncate">{label}</span>
                  {tab.notes.length > 1 && (
                    <span className="shrink-0 rounded-sm border border-line px-1 text-small text-faint tabular-nums">
                      {t("tabs.panes", { count: tab.notes.length })}
                    </span>
                  )}
                </span>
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
                onClose();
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
    </div>
  );
}
