/** The languages with a dictionary in the app. */
export type SpellLanguage = "en" | "pl" | "ru";

/** Words to check, or one to suggest others for, in one language. */
export interface SpellRequest {
  id: number;
  language: SpellLanguage;
  /** What to do: which of `words` are wrong, or what the first could be. */
  action: "check" | "suggest";
  words: readonly string[];
}

/** The answer to the request with the same `id`. */
export type SpellReply =
  { id: number; words: string[] } | { id: number; error: string };
