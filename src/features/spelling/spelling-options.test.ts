import { afterEach, describe, expect, test } from "bun:test";
import {
  isNoteChecked,
  moveUncheckedNotes,
  ownWords,
  setNoteChecked,
  spellingEnabledPreference,
  uncheckedNotesPreference,
} from "./spelling-options";

afterEach(() => {
  for (const word of ownWords.get()) ownWords.remove(word);
});

test("own words are known in any case, once, in order", () => {
  ownWords.add("скриншот");
  ownWords.add("Carbon");
  ownWords.add("carbon");
  expect(ownWords.get()).toHaveLength(2);
  expect(ownWords.has("Скриншот")).toBe(true);
  ownWords.remove("Carbon");
  expect(ownWords.has("carbon")).toBe(false);
});

describe("notes not checked", () => {
  afterEach(() => {
    spellingEnabledPreference.reset();
    uncheckedNotesPreference.reset();
  });

  test("one turned off leaves the module and the others on", () => {
    spellingEnabledPreference.set(true);
    setNoteChecked("a.md", false);
    expect(isNoteChecked("a.md")).toBe(false);
    expect(isNoteChecked("b.md")).toBe(true);
    expect(spellingEnabledPreference.get()).toBe(true);
    setNoteChecked("a.md", true);
    expect(isNoteChecked("a.md")).toBe(true);
  });

  test("none is checked while the module is off", () => {
    spellingEnabledPreference.set(false);
    expect(isNoteChecked("a.md")).toBe(false);
  });

  test("the choice follows a note and a folder that move", () => {
    spellingEnabledPreference.set(true);
    setNoteChecked("work/a.md", false);
    moveUncheckedNotes("work/a.md", "work/b.md");
    moveUncheckedNotes("work", "old/work");
    expect(uncheckedNotesPreference.get()).toEqual(["old/work/b.md"]);
  });
});
