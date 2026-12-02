import { toggleGraph, useGraphOpen } from "../../features/graph/use-graph-view";
import { useT } from "../../features/i18n/i18n";
import { Tooltip } from "../../features/ui/Tooltip";
import { toolbarIcons } from "./toolbar-icons";

/**
 * The button in the top row that shows the graph of the whole vault in
 * place of the notes, or hides it: pressed while it is shown. Beside the
 * buttons of the side panels, as it changes what the window shows too.
 */
export function GraphButton({ shortcut }: { shortcut?: string }) {
  const t = useT();
  const open = useGraphOpen();
  const label = t(open ? "graph.close" : "graph.open");
  return (
    <Tooltip label={label} shortcut={shortcut}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={open}
        // As the buttons of the side panels: the whole height of the row
        // takes the click, a rounded square around the icon lights up.
        className={`group flex h-full w-10 shrink-0 items-center justify-center outline-none hover:text-fg ${
          open ? "text-fg" : "text-muted"
        }`}
        onClick={toggleGraph}
      >
        <span
          className={`flex size-8 items-center justify-center rounded-md transition-colors duration-100 group-hover:bg-selected group-focus-visible:ring-1 group-focus-visible:ring-line-strong ${
            open ? "bg-selected" : ""
          }`}
        >
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {toolbarIcons.graph}
          </svg>
        </span>
      </button>
    </Tooltip>
  );
}
