import { describe, expect, test } from "bun:test";
import { keepNoteKey, noteKey } from "./note-key";

describe("noteKey", () => {
  test("is the path of a note never renamed", () => {
    expect(noteKey("plain.md")).toBe("plain.md");
  });

  test("stays with the note as it is renamed, again too", () => {
    const key = noteKey("a.md");
    keepNoteKey("a.md", "b.md");
    expect(noteKey("b.md")).toBe(key);
    keepNoteKey("b.md", "c.md");
    expect(noteKey("c.md")).toBe(key);
  });

  test("is another one for a new note at the old path", () => {
    keepNoteKey("old.md", "new.md");
    expect(noteKey("old.md")).not.toBe(noteKey("new.md"));
  });

  test("stays with a note renamed back", () => {
    const key = noteKey("x.md");
    keepNoteKey("x.md", "y.md");
    keepNoteKey("y.md", "x.md");
    expect(noteKey("x.md")).toBe(key);
    expect(noteKey("y.md")).not.toBe(key);
  });
});
