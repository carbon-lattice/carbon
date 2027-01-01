import { afterAll, expect, test } from "bun:test";
import type { SpellReply, SpellRequest } from "../../../workers/spell-messages";

const KNOWN = { en: "right", pl: "dobrze", ru: "верно" };

/** Knows "right", and in Polish "dobrze", and answers "suggest" only when told to. */
class FakeWorker {
  static held: (() => void)[] = [];
  onmessage: ((event: { data: SpellReply }) => void) | null = null;
  postMessage({ id, language, action, words }: SpellRequest) {
    const reply = (answer: string[]) =>
      this.onmessage?.({ data: { id, words: answer } });
    if (action === "check") {
      queueMicrotask(() =>
        reply(words.filter((word) => word !== KNOWN[language])),
      );
    } else {
      FakeWorker.held.push(() => reply(words[0] === "wrnog" ? ["wrong"] : []));
    }
  }
  terminate() {}
}

const realWorker = globalThis.Worker;
globalThis.Worker = FakeWorker as unknown as typeof Worker;
afterAll(() => {
  globalThis.Worker = realWorker;
});

test("a word is misspelled once its suggestions are there", async () => {
  const { isMisspelled, onSpellingChange, suggestionsFor } =
    await import("./spell-checker");
  const words = ["right", "wrnog", "xqzt"];
  const marked = () => words.filter((word) => isMisspelled(word, ["en"]));
  const answerNext = async () => {
    while (FakeWorker.held.length === 0) await Bun.sleep(5);
    const told = new Promise<void>((resolve) => {
      const stop = onSpellingChange(() => {
        stop();
        resolve();
      });
    });
    FakeWorker.held.shift()!();
    await told;
  };

  expect(marked()).toEqual([]);
  while (FakeWorker.held.length === 0) await Bun.sleep(5);
  // Known to be wrong, but not yet what it could be.
  expect(marked()).toEqual([]);

  await answerNext();
  expect(marked()).toEqual(["wrnog"]);
  expect(suggestionsFor("wrnog", ["en"])).toEqual(["wrong"]);

  // Nothing to offer: marked all the same.
  await answerNext();
  expect(marked()).toEqual(["wrnog", "xqzt"]);
  expect(suggestionsFor("xqzt", ["en"])).toEqual([]);
});

test("a word is right if any language turned on knows it", async () => {
  const { isMisspelled } = await import("./spell-checker");
  const { spellLanguagesPreference } =
    await import("../../spelling/spelling-options");
  const settle = async (word: string) => {
    isMisspelled(word, ["en", "pl"]);
    for (let waited = 0; waited < 400; waited += 10) {
      FakeWorker.held.shift()?.();
      await Bun.sleep(10);
    }
    return isMisspelled(word, ["en", "pl"]);
  };
  // Polish is off at first: the word is looked up in English alone.
  expect(await settle("dobrze")).toBe(true);
  spellLanguagesPreference.set(["en", "pl"]);
  expect(await settle("dobrze")).toBe(false);
  expect(await settle("right")).toBe(false);
  expect(await settle("dobzre")).toBe(true);
  spellLanguagesPreference.reset();
});
