/** The tokens of a format, each with what it writes of a date. */
type Tokens = Record<string, (date: Date) => string>;

const two = (value: number) => String(value).padStart(2, "0");
const hour12 = (date: Date) => date.getHours() % 12 || 12;

const DAY_TOKENS: Tokens = {
  YYYY: (date) => String(date.getFullYear()),
  YY: (date) => String(date.getFullYear()).slice(-2),
  MM: (date) => two(date.getMonth() + 1),
  M: (date) => String(date.getMonth() + 1),
  DD: (date) => two(date.getDate()),
  D: (date) => String(date.getDate()),
};

const TIME_TOKENS: Tokens = {
  HH: (date) => two(date.getHours()),
  H: (date) => String(date.getHours()),
  hh: (date) => two(hour12(date)),
  h: (date) => String(hour12(date)),
  mm: (date) => two(date.getMinutes()),
  m: (date) => String(date.getMinutes()),
  ss: (date) => two(date.getSeconds()),
  s: (date) => String(date.getSeconds()),
  A: (date) => (date.getHours() < 12 ? "AM" : "PM"),
  a: (date) => (date.getHours() < 12 ? "am" : "pm"),
};

/**
 * Writes `date` as `format` says, by `tokens`: what is in [brackets] is
 * written as it is, the brackets left out; anything else too. The longer
 * tokens come first, so YYYY is not read as YY twice.
 */
function formatBy(tokens: Tokens, format: string, date: Date): string {
  const names = Object.keys(tokens).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`\\[([^\\]]*)\\]|${names.join("|")}`, "g");
  return format.replace(
    pattern,
    (token, literal: string | undefined) =>
      literal ?? tokens[token]?.(date) ?? token,
  );
}

/**
 * `day` written as `format` says: YYYY the year, YY its last two digits,
 * MM and M the month, DD and D the day of the month, with and without a
 * zero before a single digit. What is in [brackets] is written as it is,
 * the brackets left out; anything else too. A "/" makes folders, as
 * "YYYY/MM/YYYY-MM-DD". Only the date: the names of daily notes, which
 * a letter of the time would change.
 */
export function formatDay(format: string, day: Date): string {
  return formatBy(DAY_TOKENS, format, day);
}

/**
 * `date` written as `format` says, as `formatDay` with the time besides:
 * HH and H the hour from 0 to 23, hh and h from 1 to 12, mm and m the
 * minutes, ss and s the seconds, A "AM" or "PM" and a "am" or "pm". As in
 * the fields of templates, `{{date}}` and `{{time}}`.
 */
export function formatDate(format: string, date: Date): string {
  return formatBy({ ...DAY_TOKENS, ...TIME_TOKENS }, format, date);
}
