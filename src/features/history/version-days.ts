import type { NoteVersion } from "@carbon-lattice/core";

/** The versions of one day, the newest first, under a title. */
export interface DayGroup {
  /** The day, as `YYYY-MM-DD` in local time. */
  key: string;
  /** "Today", "Yesterday", or the date. */
  title: string;
  versions: NoteVersion[];
}

/** `versions`, the newest first, in groups by the local day they are of. */
export function dayGroups(
  versions: readonly NoteVersion[],
  language: string,
  now = Date.now(),
): DayGroup[] {
  const relative = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  const thisYear = new Date(now).getFullYear();
  const sameYear = new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "long",
  });
  const otherYear = new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const today = dayNumber(now);
  const groups: DayGroup[] = [];
  for (const version of versions) {
    const date = new Date(version.time);
    const key = dayKey(date);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.versions.push(version);
      continue;
    }
    const daysAgo = today - dayNumber(version.time);
    const title =
      daysAgo === 0 || daysAgo === 1
        ? capitalize(relative.format(-daysAgo, "day"), language)
        : (date.getFullYear() === thisYear ? sameYear : otherYear).format(date);
    groups.push({ key, title, versions: [version] });
  }
  return groups;
}

/** Days since the epoch, counted in local time. */
function dayNumber(time: number): number {
  const date = new Date(time);
  return Math.round(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  );
}

function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function capitalize(text: string, language: string): string {
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}
