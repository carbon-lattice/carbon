import { describe, expect, test } from "bun:test";
import { fileTypeOf, opensInTab, sizeOf, startOf } from "./media-file";

describe("fileTypeOf", () => {
  test("by the ending, whatever its case", () => {
    expect(fileTypeOf("a/Paper.PDF")?.kind).toBe("pdf");
    expect(fileTypeOf("song.mp3")).toEqual({
      kind: "audio",
      type: "audio/mpeg",
    });
    expect(fileTypeOf("clip.webm")?.kind).toBe("video");
    expect(fileTypeOf("photo.png")?.kind).toBe("image");
  });

  test("nothing for a note, an archive or a bare name", () => {
    for (const name of ["Note.md", "a.zip", "pdf", "a.pdf/b", "x.toString"]) {
      expect(opensInTab(name)).toBe(false);
    }
  });
});

test("startOf reads a page or a time", () => {
  expect(startOf("page=3")).toBe(3);
  expect(startOf("t=1.5")).toBe(1.5);
  expect(startOf("height=400&page=2")).toBe(2);
  expect(startOf("Heading")).toBeNull();
  expect(startOf(null)).toBeNull();
});

test("sizeOf reads a width, and a height", () => {
  expect(sizeOf("300")).toEqual({ width: 300, height: null });
  expect(sizeOf("300x200")).toEqual({ width: 300, height: 200 });
  expect(sizeOf("A name")).toBeNull();
});
