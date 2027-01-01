import { describe, expect, test } from "bun:test";
import { ChangeSet, Text } from "@codemirror/state";
import {
  FADE_MS,
  mapMarks,
  nextMarks,
  settleMarks,
  wavesOf,
  type SpellMark,
} from "./spell-marks";

const always = () => true;
const never = () => false;
const on = (from: number, to: number): SpellMark => ({
  from,
  to,
  state: "on",
  until: 0,
});

describe("nextMarks", () => {
  test("a word found wrong comes in, then stays", () => {
    const marks = nextMarks([], [{ from: 2, to: 6 }], always, always, 100);
    expect(marks[0].state).toBe("in");
    expect(settleMarks(marks, 100)[0].state).toBe("in");
    expect(settleMarks(marks, 100 + FADE_MS)[0].state).toBe("on");
  });

  test("one scrolled to is there at once", () => {
    const marks = nextMarks([], [{ from: 2, to: 6 }], never, always, 0);
    expect(marks[0].state).toBe("on");
  });

  test("one that is right now goes out, then is gone", () => {
    const marks = nextMarks([on(2, 6)], [], always, always, 100);
    expect(marks[0].state).toBe("out");
    expect(settleMarks(marks, 100 + FADE_MS)).toEqual([]);
  });

  test("one scrolled away is gone at once", () => {
    expect(nextMarks([on(2, 6)], [], always, never, 0)).toEqual([]);
  });

  test("one still wrong is left as it is, and one wrong again comes in", () => {
    const wrong = [{ from: 2, to: 6 }];
    expect(nextMarks([on(2, 6)], wrong, always, always, 0)).toEqual([on(2, 6)]);
    const out = nextMarks([on(2, 6)], [], always, always, 0);
    const again = nextMarks(out, wrong, always, always, 50);
    expect(again.map(({ state }) => state)).toEqual(["in"]);
  });
});

describe("mapMarks", () => {
  const map = (text: string, from: number, to: number, insert: string) => {
    const changes = ChangeSet.of({ from, to, insert }, text.length);
    const doc = changes.apply(Text.of([text]));
    return mapMarks([on(2, 6)], changes, doc).map(({ from, to }) =>
      doc.sliceString(from, to),
    );
  };

  test("a corrected word keeps its mark, to go out", () => {
    expect(map("a wrnog b", 2, 7, "wrong")).toEqual(["wrong"]);
  });

  test("not a deleted one, nor one lost in a longer text", () => {
    expect(map("a abcd b", 2, 6, "")).toEqual([]);
    expect(map("a abcd b", 0, 8, "quite another text")).toEqual([]);
  });
});

test("a word with hyphens has a wave for each part", () => {
  expect(wavesOf("кокой-нибудь", 10)).toEqual([
    { from: 10, to: 16 },
    { from: 16, to: 22 },
  ]);
  expect(wavesOf("слово", 0)).toEqual([{ from: 0, to: 5 }]);
});
