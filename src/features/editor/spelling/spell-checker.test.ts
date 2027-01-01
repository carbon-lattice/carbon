import { afterAll, expect, test } from "bun:test";
import type { SpellReply, SpellRequest } from "../../../workers/spell-messages";

/** Knows "right" alone, and answers "suggest" only when told to. */
class FakeWorker {
  static held: (() => void)[] = [];
  onmessage: ((event: { data: SpellReply }) => void) | null = null;
  postMessage({ id, action, words }: SpellRequest) {
    const reply = (answer: string[]) =>
      this.onmessage?.({ data: { id, words: answer } });
    if (action === "check") {
      queueMicrotask(() => reply(words.filter((word) => word !== "right")));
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
  const marked = () => words.filter((word) => isMisspelled(word, "en"));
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
  expect(suggestionsFor("wrnog")).toEqual(["wrong"]);

  // Nothing to offer: marked all the same.
  await answerNext();
  expect(marked()).toEqual(["wrnog", "xqzt"]);
  expect(suggestionsFor("xqzt")).toEqual([]);
});
