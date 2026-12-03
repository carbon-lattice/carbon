import { useCallback, useEffect, useState } from "react";
import { DEFAULT_FILTERS, type GraphFilters } from "./use-graph-data";
import { readStoredJson, writeStoredJson } from "../../lib/storage";
import { isRecord } from "../../lib/guards";

const KEY = "carbon.graph.filters";

/**
 * The filters of the graph of the vault (C-506) and how it draws its
 * notes (C-507), remembered between app starts. `change` takes the filters to change; the rest stay.
 */
export function useGraphFilters(): {
  filters: GraphFilters;
  change(patch: Partial<GraphFilters>): void;
} {
  const [filters, setFilters] = useState(load);
  useEffect(() => {
    writeStoredJson(KEY, filters);
  }, [filters]);
  const change = useCallback(
    (patch: Partial<GraphFilters>) =>
      setFilters((old) => ({ ...old, ...patch })),
    [],
  );
  return { filters, change };
}

function load(): GraphFilters {
  const saved = readStoredJson(KEY);
  if (!isRecord(saved)) return DEFAULT_FILTERS;
  const { tag, orphans, missing, sizeByLinks, colorBy } =
    saved as Partial<GraphFilters>;
  return {
    tag: typeof tag === "string" ? tag : DEFAULT_FILTERS.tag,
    sizeByLinks:
      typeof sizeByLinks === "boolean"
        ? sizeByLinks
        : DEFAULT_FILTERS.sizeByLinks,
    colorBy:
      colorBy === "none" || colorBy === "folder" || colorBy === "tag"
        ? colorBy
        : DEFAULT_FILTERS.colorBy,
    orphans: typeof orphans === "boolean" ? orphans : DEFAULT_FILTERS.orphans,
    missing: typeof missing === "boolean" ? missing : DEFAULT_FILTERS.missing,
  };
}
