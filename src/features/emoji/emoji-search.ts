/*
 * The emoji of the emoji picker and the search through them, apart from
 * where the data comes from (`emoji-data.ts`), so they can be tested.
 */

/** An emoji as emojibase lists it ("compact" data). */
export interface CompactEmoji {
  hexcode: string;
  label: string;
  unicode: string;
  group?: number;
  order?: number;
  tags?: string[];
}

/** One emoji of the picker. */
export interface Emoji {
  unicode: string;
  /** Its name, in the language of the interface. */
  label: string;
  group: number;
  /** Its name and tags, in lower case, as the search reads them. */
  words: string;
}

/**
 * The groups the picker shows, in their order: emojibase numbers them,
 * and 2 is the parts that make others, as the skin tones, not shown.
 */
export const EMOJI_GROUPS = [0, 1, 3, 4, 5, 6, 7, 8, 9] as const;
export type EmojiGroup = (typeof EMOJI_GROUPS)[number];

/**
 * The emoji of the groups shown, in their order. `others` are the same in
 * other languages, by hexcode: a search finds them by those names too, as
 * "smile" in a Russian interface.
 */
export function toEmojis(
  data: readonly CompactEmoji[],
  ...others: readonly (readonly CompactEmoji[])[]
): Emoji[] {
  const shown = new Set<number>(EMOJI_GROUPS);
  const extra = new Map<string, string[]>();
  for (const list of others) {
    for (const emoji of list) {
      const words = extra.get(emoji.hexcode) ?? [];
      words.push(emoji.label, ...(emoji.tags ?? []));
      extra.set(emoji.hexcode, words);
    }
  }
  return data
    .filter((emoji) => emoji.group !== undefined && shown.has(emoji.group))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((emoji) => ({
      unicode: emoji.unicode,
      label: emoji.label,
      group: emoji.group!,
      words: [
        emoji.label,
        ...(emoji.tags ?? []),
        ...(extra.get(emoji.hexcode) ?? []),
      ]
        .join(" ")
        .toLowerCase(),
    }));
}

/**
 * The emoji that have every word of `query` in their name or tags: those
 * whose name starts with it first, then those whose name has it, then
 * the rest, each in their usual order.
 */
export function searchEmojis(emojis: readonly Emoji[], query: string): Emoji[] {
  const text = query.trim().toLowerCase();
  const words = text.split(/\s+/).filter((word) => word !== "");
  if (words.length === 0) return [...emojis];
  const rank = (emoji: Emoji) => {
    const label = emoji.label.toLowerCase();
    return label.startsWith(text) ? 0 : label.includes(text) ? 1 : 2;
  };
  return emojis
    .filter((emoji) => words.every((word) => emoji.words.includes(word)))
    .map((emoji, index) => ({ emoji, index, rank: rank(emoji) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ emoji }) => emoji);
}
