import { fold } from "./fold";

const COMPARISON = /^([<>])(=?)\s*(.+)$/su;
const NUMBER = /^-?\d+(?:\.\d+)?$/u;
const DATE = /^\d{4}(?:-\d{2}){0,2}/u;

/**
 * Whether the value of a property fits what was typed after the ":" of
 * `[key:value]`, as in Obsidian: it has that text, whatever the case;
 * `"quoted"`, it is that text; `>5` and `<=2026-01-31` compare numbers and
 * dates; `null` is a property without a value; `a OR b` is either. Of a
 * list, one item is enough.
 */
export function propertyTest(typed: string): (value: unknown) => boolean {
  const tests = typed
    .split(/\s+OR(?:\s+|$)/u)
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map(testOf);
  return (value) =>
    tests.some((test) =>
      Array.isArray(value) && value.length > 0 ? value.some(test) : test(value),
    );
}

function testOf(typed: string): (value: unknown) => boolean {
  if (typed.toLowerCase() === "null") return isEmpty;
  const comparison = COMPARISON.exec(typed);
  if (comparison !== null) {
    const [, sign, orEqual, limit] = comparison;
    return (value) => {
      const order = compare(textOf(value), limit);
      if (order === null) return false;
      if (order === 0) return orEqual !== "";
      return sign === "<" ? order < 0 : order > 0;
    };
  }
  const exact = /^"([^"]*)"?$/u.exec(typed);
  const wanted = fold(exact?.[1] ?? typed).text;
  return (value) => {
    if (isEmpty(value)) return false;
    const text = fold(textOf(value)).text;
    return exact === null ? text.includes(wanted) : text === wanted;
  };
}

function isEmpty(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value.trim();
  return JSON.stringify(value) ?? "";
}

/** Below, at or above zero, or `null` if the two do not compare. */
function compare(value: string, limit: string): number | null {
  if (NUMBER.test(value) && NUMBER.test(limit)) {
    return Number(value) - Number(limit);
  }
  if (!DATE.test(value) || !DATE.test(limit)) return null;
  // As much of the date as was typed: "2026-01" is the whole month.
  const start = value.slice(0, limit.length);
  return start < limit ? -1 : start > limit ? 1 : 0;
}
