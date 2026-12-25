import { afterEach, expect, test } from "bun:test";
import { ownWords } from "./spelling-options";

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
