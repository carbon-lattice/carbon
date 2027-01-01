/** Six weeks, so the calendar keeps its height from month to month. */
const SHOWN_DAYS = 6 * 7;

/**
 * The days a calendar shows for the month of `month`, whole weeks that
 * start on `firstWeekday` (0 is Sunday, as `Date.getDay`): the days of the
 * month, and those of the months beside it that fill the weeks up.
 */
export function monthDays(month: Date, firstWeekday: number): Date[] {
  const year = month.getFullYear();
  const index = month.getMonth();
  const before = (new Date(year, index, 1).getDay() - firstWeekday + 7) % 7;
  return Array.from(
    { length: SHOWN_DAYS },
    (_, i) => new Date(year, index, 1 - before + i),
  );
}

/** The first day of the month `count` months after the one of `month`. */
export function addMonths(month: Date, count: number): Date {
  return new Date(month.getFullYear(), month.getMonth() + count, 1);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The number in its year of the week that starts on the day `start`. Weeks
 * from Monday are counted by ISO 8601: the first is the one with most of
 * its days in the new year. Others as in the USA: the one with 1 January.
 */
export function weekNumber(start: Date): number {
  // The day whose year the week is of: Thursday, or the last one.
  const decisive = start.getDay() === 1 ? 3 : 6;
  // In UTC, where every day is as long.
  const day = new Date(
    Date.UTC(start.getFullYear(), start.getMonth(), start.getDate() + decisive),
  );
  const newYear = Date.UTC(day.getUTCFullYear(), 0, 1);
  return Math.floor((day.getTime() - newYear) / DAY_MS / 7) + 1;
}

/** The day `day` at the time of day of `time`. */
export function atTimeOf(day: Date, time: Date): Date {
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    time.getHours(),
    time.getMinutes(),
    time.getSeconds(),
  );
}

/** What newer engines tell of the weeks of a locale; 7 is Sunday. */
interface WeekLocale {
  getWeekInfo?: () => { firstDay: number };
  weekInfo?: { firstDay: number };
}

/**
 * The day a week starts on where `locale` is spoken, as `Date.getDay`
 * counts: Monday if the engine does not know.
 */
export function firstWeekdayOf(locale: string): number {
  try {
    const known = new Intl.Locale(locale) as WeekLocale;
    const info = known.getWeekInfo?.() ?? known.weekInfo;
    return (info?.firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
}
