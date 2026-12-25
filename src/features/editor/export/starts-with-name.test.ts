import { expect, test } from "bun:test";
import { startsWithName } from "./starts-with-name";

test("a first heading that is the name of the note", () => {
  expect(startsWithName("# My note\n\ntext", "My note")).toBe(true);
  expect(startsWithName("\n# my note", "My note")).toBe(true);
});

test("not another heading, a lower one, or one further down", () => {
  expect(startsWithName("# Other", "My note")).toBe(false);
  expect(startsWithName("## My note", "My note")).toBe(false);
  expect(startsWithName("text\n\n# My note", "My note")).toBe(false);
  expect(startsWithName("", "My note")).toBe(false);
});
