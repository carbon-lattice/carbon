import { createSignal } from "../../../lib/signal";
import type {
  SpellLanguage,
  SpellReply,
  SpellRequest,
} from "../../../workers/spell-messages";
import { log } from "../../log/log";
import { mergeSuggestions } from "./merge-suggestions";
import {
  ownWords,
  spellingEnabledPreference,
  spellLanguagesPreference,
} from "../../spelling/spelling-options";

/*
 * What is known of the spelling of words, for every editor: asked of the
 * worker (`spell-worker.ts`) once a word, and remembered. A wrong word
 * counts as wrong once it is known what it could be as well: the menu on
 * it has the suggestions at hand as it opens.
 */

interface Pending {
  resolve: (words: string[]) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, Pending>();

/**
 * By word and the languages it was looked up in (`keyOf`): `false` for a right one, for a wrong one what it could be, if
 * anything, and `null` while that is being asked.
 */
const known = new Map<string, readonly string[] | false | null>();
/** By languages, joined: the words to look up in them. */
const waiting = new Map<
  string,
  { languages: readonly SpellLanguage[]; words: Set<string> }
>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** Wrong words still to be asked what they could be, the next one first. */
let wrongWords: { word: string; languages: readonly SpellLanguage[] }[] = [];
/** Whether `suggest` goes through them now. */
let suggesting = false;
let tellTimer: ReturnType<typeof setTimeout> | undefined;
/** The dictionaries cannot be read: not asked again until turned on anew. */
let failed = false;

/** A pause in typing before the words typed are asked about, in ms. */
const ASK_DELAY = 150;
/**
 * How long words found wrong gather before the notes are told, in ms: each
 * time, all the words in sight are marked anew.
 */
const TELL_DELAY = 100;
/** Words remembered; a vault read through should not fill the memory. */
const KEPT = 50_000;
const SUGGESTIONS = 5;

const changes = createSignal();
/** Told when more is known: the words of a note are marked anew. */
export const onSpellingChange = changes.subscribe;

/**
 * Whether no dictionary of `languages` that is on knows `word`; `false` as well while that,
 * or what it could be (`suggestionsFor`), is not known yet;
 * `onSpellingChange` tells when it is.
 */
export function isMisspelled(
  word: string,
  languages: readonly SpellLanguage[],
): boolean {
  const on = turnedOn(languages);
  if (on.length === 0) return false;
  const key = keyOf(word, on);
  const answer = known.get(key);
  if (answer !== undefined) {
    return Array.isArray(answer) && !ownWords.has(word);
  }
  if (failed) return false;
  known.set(key, null);
  const together = on.join();
  let asked = waiting.get(together);
  if (asked === undefined) {
    waiting.set(together, (asked = { languages: on, words: new Set() }));
  }
  asked.words.add(word);
  clearTimeout(timer);
  timer = setTimeout(askWaiting, ASK_DELAY);
  return false;
}

/** What a misspelled `word` could be, the likeliest first. */
export function suggestionsFor(
  word: string,
  languages: readonly SpellLanguage[],
): readonly string[] {
  return known.get(keyOf(word, turnedOn(languages))) || [];
}

function turnedOn(languages: readonly SpellLanguage[]) {
  const on = spellLanguagesPreference.get();
  return languages.filter((language) => on.includes(language));
}

/** With the languages: another one turned on may know the word. */
function keyOf(word: string, languages: readonly SpellLanguage[]): string {
  return `${languages.join()} ${word}`;
}

function askWaiting(): void {
  for (const { languages, words: asked } of waiting.values()) {
    const words = [...asked];
    findWrong(languages, words).then(
      (wrong) => {
        if (known.size > KEPT) known.clear();
        for (const word of words) known.set(keyOf(word, languages), false);
        for (const word of wrong) known.set(keyOf(word, languages), null);
        // Before those left from earlier: these are in sight now.
        wrongWords = [
          ...wrong.map((word) => ({ word, languages })),
          ...wrongWords,
        ];
        void suggest();
      },
      (reason: unknown) => {
        fail(reason);
      },
    );
  }
  waiting.clear();
}

/** Those of `words` that no dictionary of `languages` knows. */
async function findWrong(
  languages: readonly SpellLanguage[],
  words: string[],
): Promise<string[]> {
  let wrong = words;
  for (const language of languages) {
    if (wrong.length === 0) break;
    wrong = await ask(language, "check", wrong);
  }
  return wrong;
}

/**
 * Asks what the wrong words could be, one at a time: it takes the worker
 * tens of milliseconds a word, and words to check come in between.
 */
async function suggest(): Promise<void> {
  if (suggesting) return;
  suggesting = true;
  for (let next = wrongWords.shift(); next; next = wrongWords.shift()) {
    const { word, languages } = next;
    const asked = worker;
    let words: string[] = [];
    try {
      const lists = await Promise.all(
        languages.map((language) => ask(language, "suggest", [word])),
      );
      words = mergeSuggestions(word, lists);
    } catch (reason) {
      // The worker stopped, and what was known is forgotten.
      if (worker !== asked) {
        fail(reason);
        break;
      }
      // Wrong all the same, with nothing to offer.
      log.error("No spelling suggestions", reason);
    }
    known.set(keyOf(word, languages), words.slice(0, SUGGESTIONS));
    tellTimer ??= setTimeout(() => {
      tellTimer = undefined;
      changes.notify();
    }, TELL_DELAY);
  }
  suggesting = false;
}

function fail(reason: unknown): void {
  // Turned off meanwhile: nothing went wrong.
  if (!spellingEnabledPreference.get()) return;
  failed = true;
  log.error("Spelling could not be checked", reason);
}

function ask(
  language: SpellLanguage,
  action: SpellRequest["action"],
  words: readonly string[],
): Promise<string[]> {
  return new Promise((resolve, reject) => {
    worker ??= start();
    const id = nextId++;
    pending.set(id, { resolve, reject });
    const request: SpellRequest = { id, language, action, words };
    worker.postMessage(request);
  });
}

function start(): Worker {
  const started = new Worker(
    new URL("../../../workers/spell-worker.ts", import.meta.url),
    { type: "module", name: "spell" },
  );
  started.onmessage = ({ data }: MessageEvent<SpellReply>) => {
    const asked = pending.get(data.id);
    pending.delete(data.id);
    if ("error" in data) asked?.reject(new Error(data.error));
    else asked?.resolve(data.words);
  };
  started.onerror = (event) => {
    event.preventDefault();
    stop(event.message || "The spelling worker failed");
  };
  return started;
}

/** Stops the worker, its dictionaries with it, and forgets the words. */
function stop(why: string): void {
  worker?.terminate();
  worker = null;
  clearTimeout(timer);
  clearTimeout(tellTimer);
  tellTimer = undefined;
  waiting.clear();
  wrongWords = [];
  known.clear();
  const asked = [...pending.values()];
  pending.clear();
  for (const { reject } of asked) reject(new Error(why));
}

spellingEnabledPreference.subscribe(() => {
  failed = false;
  if (!spellingEnabledPreference.get()) stop("Spelling was turned off");
});
spellLanguagesPreference.subscribe(changes.notify);
ownWords.subscribe(changes.notify);
