import type { NotePath, Vault } from "@carbon/core";
import { useEffect, useState } from "react";
import { useT } from "../i18n/i18n";
import { useLocalGraphData } from "./use-graph-data";
import { GraphCanvas } from "./GraphCanvas";

/** The depths a local graph can have, in links from its note. */
const DEPTHS = [1, 2, 3] as const;
const DEPTH_KEY = "carbon.graph.localDepth";

interface LocalGraphViewProps {
  vault: Vault;
  /** The note the graph is around. */
  path: NotePath;
  onOpen(path: NotePath, newTab: boolean): void;
}

/**
 * The graph around one note (C-504): the notes at most a few links from
 * it, whichever way the links go, and the links between them. It follows
 * the note as it changes and as another note is opened. The depth is
 * remembered between app starts.
 */
export function LocalGraphView({ vault, path, onOpen }: LocalGraphViewProps) {
  const t = useT();
  const [depth, setDepth] = useState(loadDepth);
  useEffect(() => {
    try {
      localStorage.setItem(DEPTH_KEY, String(depth));
    } catch {
      // Without storage it works, it only forgets the depth.
    }
  }, [depth]);
  const data = useLocalGraphData(vault, path, depth);
  return (
    <GraphCanvas
      data={data}
      // Apart from the graph of the vault, whose layout is far wider.
      layoutKey={`${vault.root}#local`}
      // Another depth keeps the camera, as the settings of the graph do.
      viewKey={path}
      current={path}
      onOpen={onOpen}
      // A local graph has few notes: their titles always show.
      labelPixels={0}
      fill={0.7}
      label={t("graph.localLabel")}
      emptyText={t("graph.notIndexed")}
    >
      <div
        role="radiogroup"
        aria-label={t("graph.depth")}
        className="absolute right-3 bottom-3 flex items-center gap-0.5 rounded-md border border-line bg-panel p-0.5 text-small whitespace-nowrap"
      >
        <span className="px-1 text-faint">{t("graph.depth")}</span>
        {DEPTHS.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={depth === value}
            className={`h-5 min-w-5 rounded px-1 outline-none focus-visible:ring-1 focus-visible:ring-line-strong ${
              depth === value
                ? "bg-selected text-fg"
                : "text-muted hover:bg-raise hover:text-fg"
            }`}
            onClick={() => setDepth(value)}
          >
            {value}
          </button>
        ))}
      </div>
    </GraphCanvas>
  );
}

function loadDepth(): number {
  try {
    const saved = Number(localStorage.getItem(DEPTH_KEY));
    return DEPTHS.find((depth) => depth === saved) ?? 1;
  } catch {
    return 1;
  }
}
