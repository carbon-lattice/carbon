import { createSignal } from "../../../lib/signal";
import type {
  SpellLanguage,
  SpellReply,
  SpellRequest,
} from "../../../workers/spell-messages";
import { log } from "../../log/log";
import {
  ownWords,
  spellingEnabledPreference,
  spellLanguagesPreference,
} from "../../spelling/spelling-options";

/*
 * What is known of the spelling of words, for every editor: asked of the
 * worker (`spell-worker.ts`) once a word, and remembered.
 */

interface Pending {
  resolve: (words: string[]) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, Pending>();

/** By word: whether it is wrong, `null` while that is being asked. */
const known = new Map<string, boolean | null>();
const waiting = new Map<SpellLanguage, Set<string>>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** The dictionaries cannot be read: not asked again until turned on anew. */
let failed = false;

/** A pause in typing before the words typed are asked about, in ms. */
const ASK_DELAY = 150;
/** Words remembered; a vault read through should not fill the memory. */
const KEPT = 50_000;
const SUGGESTIONS = 5;

const changes = createSignal();
/** Told when more is known: the words of a note are marked anew. */
export const onSpellingChange = changes.subscribe;

/**
 * Whether the dictionary does not know `word`; `false` as well while it is
 * not known yet, `onSpellingChange` tells when it is.
 */
export function isMisspelled(word: string, language: SpellLanguage): boolean {
  if (!spellLanguagesPreference.get().includes(language)) return false;
  const answer = known.get(word);
  if (answer !== undefined) return answer === true && !ownWords.has(word);
  if (failed) return false;
  known.set(word, null);
  let words = waiting.get(language);
  if (words === undefined) waiting.set(language, (words = new Set()));
  words.add(word);
  clearTimeout(timer);
  timer = setTimeout(askWaiting, ASK_DELAY);
  return false;
}

/** What `word` could be, the likeliest first. */
export async function suggestionsFor(
  word: string,
  language: SpellLanguage,
): Promise<string[]> {
  const words = await ask(language, "suggest", [word]);
  return words.slice(0, SUGGESTIONS);
}

function askWaiting(): void {
  for (const [language, asked] of waiting) {
    const words = [...asked];
    ask(language, "check", words).then(
      (wrong) => {
        if (known.size > KEPT) known.clear();
        for (const word of words) known.set(word, false);
        for (const word of wrong) known.set(word, true);
        changes.notify();
      },
      (reason: unknown) => {
        // Turned off meanwhile: nothing went wrong.
        if (!spellingEnabledPreference.get()) return;
        failed = true;
        log.error("Spelling could not be checked", reason);
      },
    );
  }
  waiting.clear();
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
  waiting.clear();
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
