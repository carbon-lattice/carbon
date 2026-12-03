import type { NoteVersion } from "@carbon-lattice/core";
import { useT } from "../i18n/i18n";

/** How many lines a version added and removed: "+3 −1", in green and red. */
export function ChangeCounts({
  version,
}: {
  version: Pick<NoteVersion, "added" | "removed">;
}) {
  const t = useT();
  const { added, removed } = version;
  if (added === 0 && removed === 0) return null;
  return (
    <span
      className="shrink-0 text-small tabular-nums"
      title={t("history.changes", { added, removed })}
    >
      {added > 0 && <span className="text-(--cb-callout-green)">+{added}</span>}
      {added > 0 && removed > 0 && " "}
      {removed > 0 && (
        <span className="text-(--cb-callout-red)">−{removed}</span>
      )}
    </span>
  );
}
