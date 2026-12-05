import { describe, expect, test } from "bun:test";
import { insertTemplate } from "../src/index";

/** The note after the insert, with "|" where the cursor goes. */
function apply(
  note: string,
  from: number,
  to: number,
  template: string,
  start?: string,
) {
  const { changes, cursor } = insertTemplate(note, from, to, template, start);
  let text = note;
  // From the end, so the offsets before each change stay right.
  for (const change of [...changes].reverse()) {
    text = text.slice(0, change.from) + change.insert + text.slice(change.to);
  }
  return `${text.slice(0, cursor)}|${text.slice(cursor)}`;
}

describe("insertTemplate", () => {
  test("a template without frontmatter goes in place of the selection", () => {
    expect(apply("one two", 4, 7, "three")).toBe("one three|");
  });

  test("an empty note takes the template as it is", () => {
    expect(apply("", 0, 0, "---\ntype: day\n---\n# Day\n")).toBe(
      "---\ntype: day\n---\n# Day\n|",
    );
  });

  test("a note without frontmatter gets the template's", () => {
    expect(apply("Text\n", 5, 5, "---\ntype: day\n---\nMore\n")).toBe(
      "---\ntype: day\n---\nText\nMore\n|",
    );
  });

  test("new properties are added, the note's keep their values", () => {
    const note = "---\ntitle: Mine\n---\nText\n";
    const template = "---\ntitle: Theirs\nstatus: draft\n---\nMore";
    expect(apply(note, note.length, note.length, template)).toBe(
      "---\ntitle: Mine\nstatus: draft\n---\nText\nMore|",
    );
  });

  test("lists get the items they lack, tags whatever their case", () => {
    const note = "---\ntags: [work, Ideas]\n---\n";
    const template = "---\ntags: [ideas, meeting]\n---\n";
    expect(apply(note, note.length, note.length, template)).toBe(
      "---\ntags: [work, Ideas, meeting]\n---\n|",
    );
  });

  test("a selection in the frontmatter of the note moves after it", () => {
    const note = "---\na: 1\n---\nText";
    expect(apply(note, 4, 4, "---\nb: 2\n---\nMore ")).toBe(
      "---\na: 1\nb: 2\n---\nMore |Text",
    );
  });

  test("the cursor goes to {{cursor}}, which is taken out", () => {
    expect(apply("x", 1, 1, " a{{cursor}}b")).toBe("x a|b");
    expect(apply("", 0, 0, "---\nk: 1\n---\n# {{cursor}}\n")).toBe(
      "---\nk: 1\n---\n# |\n",
    );
  });

  test("an untouched note is replaced by the template whole", () => {
    const start = "# Plan\n\n";
    const template = "# Plan\n{{cursor}}\nText\n";
    expect(apply(start, 8, 8, template, start)).toBe("# Plan\n|\nText\n");
    // Tidied up since, as by formatting the note.
    expect(apply("# Plan\n", 7, 7, template, start)).toBe("# Plan\n|\nText\n");
    expect(apply("  \n", 1, 1, "---\na: 1\n---\nHi", start)).toBe(
      "---\na: 1\n---\nHi|",
    );
  });

  test("a note written in is not replaced", () => {
    const start = "# Plan\n\n";
    expect(apply("# Plan\n\nMine", 13, 13, " more", start)).toBe(
      "# Plan\n\nMine more|",
    );
  });

  test("a frontmatter that does not parse is not merged", () => {
    const template = "---\nkey: [oops\n---\nMore";
    expect(apply("Text", 4, 4, template)).toBe(`Text${template}|`);
    const note = "---\nkey: [oops\n---\nText";
    expect(apply(note, note.length, note.length, "---\nb: 2\n---\nMore")).toBe(
      `${note}---\nb: 2\n---\nMore|`,
    );
  });
});
