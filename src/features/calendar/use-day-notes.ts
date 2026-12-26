import { formatDay, type Vault } from "@carbon-lattice/core";
import { useEffect, useState } from "react";
import { log } from "../log/log";

/** A day as a key of a set: the same for any time of it. */
export function dayKey(day: Date): string {
  return formatDay("YYYY-MM-DD", day);
}

/**
 * The days of `days` that have a daily note, by their keys (`dayKey`),
 * looked up again as the vault changes, here or outside. Give the same
 * array while the days are the same (`useMemo`).
 */
export function useDayNotes(
  vault: Vault,
  days: readonly Date[],
): ReadonlySet<string> {
  const [found, setFound] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    // Counts the lookups: an older one must not replace a newer one.
    let latest = 0;
    const look = () => {
      const lookup = ++latest;
      vault.dailyNotes.existing(days).then(
        (existing) => {
          if (lookup === latest) setFound(new Set(existing.map(dayKey)));
        },
        (reason: unknown) => log.error("Could not look up daily notes", reason),
      );
    };
    look();
    const stopOwn = vault.on("tree", look);
    const stopOutside = vault.on("changed", look);
    return () => {
      latest = -1;
      stopOwn();
      stopOutside();
    };
  }, [vault, days]);

  return found;
}
