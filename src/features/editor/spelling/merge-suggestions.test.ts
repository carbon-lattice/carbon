import { expect, test } from "bun:test";
import { mergeSuggestions } from "./merge-suggestions";

test("the closest to the word first, each list in its order", () => {
  expect(
    mergeSuggestions("tygodna", [
      ["goodnight"],
      ["tygodnia", "tygodni", "wygodna"],
    ]),
  ).toEqual(["tygodnia", "tygodni", "wygodna", "goodnight"]);
  expect(
    mergeSuggestions("configuraton", [
      ["configuration", "configure"],
      ["konfiguracja"],
    ]),
  ).toEqual(["configuration", "configure", "konfiguracja"]);
});

test("a word of both lists once", () => {
  expect(mergeSuggestions("teh", [["the"], ["the", "tej"]])).toEqual([
    "the",
    "tej",
  ]);
});
