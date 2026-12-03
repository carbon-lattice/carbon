import type { EmojiGroup } from "./emoji-search";

/** How many emoji a row of the grid holds. */
export const COLUMNS = 9;

/** A section of the grid: the recent emoji, or a group. */
export interface Section {
  id: EmojiGroup | "recent";
  title: string;
  emojis: readonly { unicode: string; label: string }[];
}
