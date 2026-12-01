import enUrl from "emojibase-data/en/compact.json?url";
import ruUrl from "emojibase-data/ru/compact.json?url";
import type { Language } from "../i18n/i18n";
import { preference } from "../settings/preference";
import { withRecent } from "../../ui/color";
import { toEmojis, type CompactEmoji, type Emoji } from "./emoji-search";

/*
 * The emoji of the picker, from emojibase: named in the language of the
 * interface, found by the English names too. Fetched the first time the
 * picker opens, not at start: the lists are large.
 */

const URLS: Record<Language, string> = { en: enUrl, ru: ruUrl };

const loaded = new Map<Language, Promise<Emoji[]>>();

async function fetchList(language: Language): Promise<CompactEmoji[]> {
  const response = await fetch(URLS[language]);
  if (!response.ok) throw new Error(`No emoji for ${language}`);
  return (await response.json()) as CompactEmoji[];
}

/** The emoji, in the language of the interface; fetched once. */
export function loadEmojis(language: Language): Promise<Emoji[]> {
  let emojis = loaded.get(language);
  if (emojis === undefined) {
    emojis = Promise.all([
      fetchList(language),
      language === "en" ? [] : fetchList("en"),
    ]).then(([own, english]) => toEmojis(own, english));
    // A failure is tried again the next time.
    emojis.catch(() => loaded.delete(language));
    loaded.set(language, emojis);
  }
  return emojis;
}

/** How many emoji picked last the picker keeps: two rows. */
const RECENT_LIMIT = 18;

/** The emoji picked last, the latest first. */
export const recentEmojisPreference = preference<readonly string[]>(
  "carbon.emoji.recent",
  [],
  (stored) => {
    try {
      const value: unknown = JSON.parse(stored);
      if (!Array.isArray(value)) return undefined;
      return value
        .filter(
          (item): item is string =>
            typeof item === "string" && item.length > 0 && item.length <= 32,
        )
        .slice(0, RECENT_LIMIT);
    } catch {
      return undefined;
    }
  },
  (value) => JSON.stringify(value),
);

/** Remembers an emoji picked, first among the recent ones. */
export function rememberEmoji(emoji: string): void {
  recentEmojisPreference.set(
    withRecent(recentEmojisPreference.get(), emoji, RECENT_LIMIT),
  );
}
