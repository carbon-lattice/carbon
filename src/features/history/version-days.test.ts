import { describe, expect, test } from "bun:test";
import type { NoteVersion } from "@carbon-lattice/core";
import { dayGroups } from "./version-days";

const version = (id: number, time: Date): NoteVersion => ({
  id,
  path: "a.md",
  time: time.getTime(),
  source: "edit",
  hash: String(id),
  size: 0,
  added: 0,
  removed: 0,
  label: null,
});

describe("dayGroups", () => {
  const now = new Date(2026, 11, 3, 15, 0).getTime();

  test("groups by local day, today and yesterday by name", () => {
    const groups = dayGroups(
      [
        version(1, new Date(2026, 11, 3, 14, 0)),
        version(2, new Date(2026, 11, 3, 0, 5)),
        version(3, new Date(2026, 11, 2, 23, 55)),
        version(4, new Date(2026, 10, 20, 10, 0)),
        version(5, new Date(2025, 0, 2, 10, 0)),
      ],
      "en",
      now,
    );
    expect(groups.map((g) => g.title)).toEqual([
      "Today",
      "Yesterday",
      "November 20",
      "January 2, 2025",
    ]);
    expect(groups.map((g) => g.versions.map((v) => v.id))).toEqual([
      [1, 2],
      [3],
      [4],
      [5],
    ]);
  });

  test("names the days in the language of the interface", () => {
    const groups = dayGroups(
      [version(1, new Date(2026, 11, 3, 9, 0))],
      "ru",
      now,
    );
    expect(groups[0].title).toBe("Сегодня");
  });
});
