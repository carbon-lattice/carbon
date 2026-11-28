import { describe, expect, test } from "bun:test";
import { searchEmojis, toEmojis, type CompactEmoji } from "./emoji-search";

const ru: CompactEmoji[] = [
  {
    hexcode: "1F600",
    label: "широко улыбается",
    unicode: "😀",
    group: 0,
    order: 1,
    tags: ["лицо", "улыбка"],
  },
  {
    hexcode: "1F431",
    label: "морда кошки",
    unicode: "🐱",
    group: 3,
    order: 3,
    tags: ["кошка", "животное"],
  },
  {
    hexcode: "1F642",
    label: "слегка улыбается",
    unicode: "🙂",
    group: 0,
    order: 2,
    tags: ["лицо", "улыбка"],
  },
  {
    hexcode: "1F3FB",
    label: "очень светлый тон кожи",
    unicode: "🏻",
    group: 2,
    order: 4,
  },
  { hexcode: "1F1E6", label: "региональный показатель A", unicode: "🇦" },
];
const en: CompactEmoji[] = [
  { hexcode: "1F600", label: "grinning face", unicode: "😀", tags: ["smile"] },
  { hexcode: "1F431", label: "cat face", unicode: "🐱", tags: ["cat"] },
];

describe("emoji of the picker", () => {
  test("only the groups shown, in their order", () => {
    expect(toEmojis(ru).map((e) => e.unicode)).toEqual(["😀", "🙂", "🐱"]);
  });

  test("found by every word, in their name or tags", () => {
    const emojis = toEmojis(ru);
    expect(searchEmojis(emojis, "улыб").map((e) => e.unicode)).toEqual([
      "😀",
      "🙂",
    ]);
    expect(searchEmojis(emojis, "лицо слегка").map((e) => e.unicode)).toEqual([
      "🙂",
    ]);
    expect(searchEmojis(emojis, "  ").length).toBe(3);
    expect(searchEmojis(emojis, "собака")).toEqual([]);
  });

  test("a name that starts with the query comes first", () => {
    const emojis = toEmojis(ru);
    expect(searchEmojis(emojis, "слегка").map((e) => e.unicode)).toEqual([
      "🙂",
    ]);
    expect(searchEmojis(emojis, "кош").map((e) => e.unicode)).toEqual(["🐱"]);
    expect(searchEmojis(emojis, "морда").map((e) => e.unicode)).toEqual(["🐱"]);
  });

  test("found by the names of another language too", () => {
    const emojis = toEmojis(ru, en);
    expect(searchEmojis(emojis, "cat").map((e) => e.unicode)).toEqual(["🐱"]);
    expect(searchEmojis(emojis, "Smile").map((e) => e.unicode)).toEqual(["😀"]);
  });
});
