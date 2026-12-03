import {
  toggleGraph,
  useGraphOpen,
} from "../../../features/graph/use-graph-view";
import { useT } from "../../../features/i18n/i18n";
import { GraphIcon } from "../../../ui/icons";
import { Tooltip } from "../../../ui/Tooltip";
import { TopRowButton } from "../../../ui/TopRowButton";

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
      <TopRowButton
        label={label}
        icon={GraphIcon}
        pressed={open}
        aria-pressed={open}
        onClick={toggleGraph}
      />
    </Tooltip>
  );
}
