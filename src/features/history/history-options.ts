import type { Vault } from "@carbon-lattice/core";
import { useEffect } from "react";
import { preference } from "../settings/preference";

/** How many minutes one version gathers the edits that follow it. */
export const HISTORY_INTERVALS = [1, 5, 10, 15, 30] as const;

/** How many days versions are kept. */
export const HISTORY_KEEP_DAYS = [7, 30, 90, 365] as const;

function numberOf(options: readonly number[]) {
  return (stored: string): number | undefined => {
    const value = Number(stored);
    return options.includes(value) ? value : undefined;
  };
}

/** Five minutes until another is chosen, as in other note apps. */
export const historyIntervalPreference = preference<number>(
  "carbon.history.intervalMinutes",
  5,
  numberOf(HISTORY_INTERVALS),
);

export const historyKeepDaysPreference = preference<number>(
  "carbon.history.keepDays",
  30,
  numberOf(HISTORY_KEEP_DAYS),
);

/** Tells the history of `vault` how to keep versions, as the settings say. */
export function useHistoryOptions(vault: Vault): void {
  const minutes = historyIntervalPreference.use();
  const keepDays = historyKeepDaysPreference.use();
  useEffect(() => {
    vault.history.configure({ intervalMs: minutes * 60_000, keepDays });
  }, [vault, minutes, keepDays]);
}
