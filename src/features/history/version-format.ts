import type { VersionSource } from "@carbon-lattice/core";
import { useMemo } from "react";
import { useLanguage, useT, type MessageKey } from "../i18n/i18n";

const SOURCES: Record<VersionSource, MessageKey> = {
  original: "history.source.original",
  edit: "history.source.edit",
  outside: "history.source.outside",
  rewrite: "history.source.rewrite",
  restore: "history.source.restore",
};

/** How the history writes the time of a version and what made it. */
export function useVersionFormat() {
  const t = useT();
  const language = useLanguage();
  return useMemo(() => {
    const time = new Intl.DateTimeFormat(language, { timeStyle: "short" });
    const full = new Intl.DateTimeFormat(language, {
      dateStyle: "long",
      timeStyle: "short",
    });
    return {
      time: (ms: number) => time.format(ms),
      full: (ms: number) => full.format(ms),
      source: (source: VersionSource) => t(SOURCES[source]),
    };
  }, [t, language]);
}
