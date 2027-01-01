import { describe, expect, test } from "bun:test";
import { formatDay } from "@carbon/core";
import {
  addMonths,
  atTimeOf,
  firstWeekdayOf,
  monthDays,
  weekNumber,
} from "./month-days";

const text = (day: Date) => formatDay("YYYY-MM-DD", day);

describe("monthDays", () => {
  test("whole weeks from Monday, filled up from the months beside", () => {
    // 1 December 2026 is a Tuesday.
    const days = monthDays(new Date(2026, 11, 26), 1).map(text);
    expect(days).toHaveLength(42);
    expect(days[0]).toBe("2026-11-30");
    expect(days[1]).toBe("2026-12-01");
    expect(days[41]).toBe("2027-01-10");
  });

  test("from Sunday", () => {
    expect(text(monthDays(new Date(2026, 11, 1), 0)[0])).toBe("2026-11-29");
  });

  test("a month that starts with the week has no days before it", () => {
    // 1 June 2026 is a Monday.
    expect(text(monthDays(new Date(2026, 5, 1), 1)[0])).toBe("2026-06-01");
  });

  test("every day once, over a change of the clocks too", () => {
    for (let month = 0; month < 12; month++) {
      const days = monthDays(new Date(2026, month, 1), 1).map(text);
      expect(new Set(days).size).toBe(42);
    }
  });
});

test("addMonths goes over the end of a year, and from a long month", () => {
  expect(text(addMonths(new Date(2026, 11, 31), 1))).toBe("2027-01-01");
  expect(text(addMonths(new Date(2026, 0, 31), 1))).toBe("2026-02-01");
  expect(text(addMonths(new Date(2026, 0, 31), -1))).toBe("2025-12-01");
});

describe("weekNumber", () => {
  test("from Monday, by ISO 8601", () => {
    // 1 January 2027 is a Friday: still in the last week of 2026.
    expect(weekNumber(new Date(2026, 11, 28))).toBe(53);
    expect(weekNumber(new Date(2027, 0, 4))).toBe(1);
    // 1 January 2026 is a Thursday: in the first week.
    expect(weekNumber(new Date(2025, 11, 29))).toBe(1);
    expect(weekNumber(new Date(2026, 5, 29))).toBe(27);
  });

  test("from Sunday, the week of 1 January is the first", () => {
    expect(weekNumber(new Date(2026, 11, 27))).toBe(1);
    expect(weekNumber(new Date(2027, 0, 3))).toBe(2);
  });
});

test("atTimeOf keeps the day and takes the time", () => {
  expect(
    atTimeOf(new Date(2026, 1, 3), new Date(2026, 11, 26, 15, 30, 5)),
  ).toEqual(new Date(2026, 1, 3, 15, 30, 5));
});

test("firstWeekdayOf is Monday for Russian and for what is not a locale", () => {
  expect(firstWeekdayOf("ru")).toBe(1);
  expect(firstWeekdayOf("not a locale")).toBe(1);
});
