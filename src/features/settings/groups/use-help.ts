import { useMemo } from "react";
import { log } from "../../log/log";
import { newIssueUrl } from "../../help/report-bug";

/** The ways to get help that the platform gives: each may be missing. */
export interface Help {
  openLogs?: () => void;
  reportBug?: () => void;
}

/**
 * Opening the log folder and the page of a new issue, for the General
 * group and the command palette. The same object while the platform and
 * the version stay, so the commands are not offered again on every draw.
 */
export function useHelp(
  openLogFolder: (() => Promise<void>) | undefined,
  openWebPage: ((url: string) => Promise<void>) | undefined,
): Help {
  return useMemo(
    () => ({
      openLogs:
        openLogFolder &&
        (() => {
          openLogFolder().catch((reason: unknown) =>
            log.error("Could not open the log folder", reason),
          );
        }),
      reportBug:
        openWebPage &&
        (() => {
          openWebPage(newIssueUrl(__CARBON_VERSION__)).catch(
            (reason: unknown) =>
              log.error("Could not open the page to report a bug", reason),
          );
        }),
    }),
    [openLogFolder, openWebPage],
  );
}
