import { createHunspellFromStrings, type Hunspell } from "hunspell-wasm";
// By path: the packages export only a reader of files for Node.
import enAffixes from "../../node_modules/dictionary-en/index.aff?url";
import enWords from "../../node_modules/dictionary-en/index.dic?url";
import plAffixes from "../../node_modules/dictionary-pl/index.aff?url";
import plWords from "../../node_modules/dictionary-pl/index.dic?url";
import ruAffixes from "../../node_modules/dictionary-ru/index.aff?url";
import ruWords from "../../node_modules/dictionary-ru/index.dic?url";
import type { SpellLanguage, SpellReply, SpellRequest } from "./spell-messages";

/*
 * Spelling, checked by Hunspell with the dictionaries that come with the
 * app. Each is read when a word of its language is first asked about.
 */

// The part of the worker scope used here, as in `parse-worker.ts`.
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<SpellRequest>) => void) | null;
  postMessage(reply: SpellReply): void;
};

const FILES: Record<SpellLanguage, [affixes: string, words: string]> = {
  en: [enAffixes, enWords],
  pl: [plAffixes, plWords],
  ru: [ruAffixes, ruWords],
};

const dictionaries = new Map<SpellLanguage, Promise<Hunspell>>();
/** One after another: two at once would each load Hunspell anew. */
let queue: Promise<unknown> = Promise.resolve();

function dictionaryOf(language: SpellLanguage): Promise<Hunspell> {
  let dictionary = dictionaries.get(language);
  if (dictionary === undefined) {
    const files = Promise.all(FILES[language].map(read));
    dictionary = queue.then(async () => {
      const [affixes, words] = await files;
      return createHunspellFromStrings(affixes!, words!);
    });
    queue = dictionary.catch(() => {});
    dictionaries.set(language, dictionary);
  }
  return dictionary;
}

async function read(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

scope.onmessage = ({ data: { id, language, action, words } }) => {
  dictionaryOf(language)
    .then((dictionary) =>
      scope.postMessage({
        id,
        words:
          action === "check"
            ? words.filter((word) => !dictionary.testSpelling(word))
            : dictionary.getSpellingSuggestions(words[0] ?? ""),
      }),
    )
    .catch((error: unknown) =>
      scope.postMessage({
        id,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
};
