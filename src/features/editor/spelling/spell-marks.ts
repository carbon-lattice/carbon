import type { ChangeDesc, Text } from "@codemirror/state";

/** How long a wave takes to come in or to go out, in milliseconds. */
export const FADE_MS = 200;

interface Span {
  from: number;
  to: number;
}

/**
 * The wave under a word spelled wrong: coming in, there, or going out,
 * when the word is right by now but still marked until the wave is gone.
 */
export interface SpellMark extends Span {
  state: "in" | "on" | "out";
  /** When it is in, or gone. */
  until: number;
}

/**
 * The marks after an edit. One whose word was corrected is kept, on what
 * is there now, for its wave to go out; not one whose word was deleted, or
 * lost in a longer text put in its place.
 */
export function mapMarks(
  marks: readonly SpellMark[],
  changes: ChangeDesc,
  doc: Text,
): SpellMark[] {
  const mapped: SpellMark[] = [];
  let last = -1;
  for (const mark of marks) {
    const from = changes.mapPos(mark.from, -1);
    const to = changes.mapPos(mark.to, 1);
    if (from < last || from === to) continue;
    if (/\s/.test(doc.sliceString(from, to))) continue;
    mapped.push({ ...mark, from, to });
    last = to;
  }
  return mapped;
}

/**
 * The marks now that the words `wrong` are spelled wrong, in order. A new
 * one comes in if its place was `seen` before; one scrolled to is there at
 * once. One of a word that is right now goes out, while it is `shown`.
 */
export function nextMarks(
  marks: readonly SpellMark[],
  wrong: readonly Span[],
  seen: (at: number) => boolean,
  shown: (at: number) => boolean,
  now: number,
): SpellMark[] {
  const before = new Map(marks.map((mark) => [mark.from, mark]));
  const next = wrong.map(({ from, to }): SpellMark => {
    const old = before.get(from);
    if (old !== undefined && old.state !== "out") return { ...old, to };
    return seen(from)
      ? { from, to, state: "in", until: now + FADE_MS }
      : { from, to, state: "on", until: now };
  });
  const leaving = marks.filter(
    ({ from, to }) =>
      shown(from) && !wrong.some((word) => word.from < to && from < word.to),
  );
  for (const mark of leaving) {
    next.push(
      mark.state === "out"
        ? mark
        : { ...mark, state: "out", until: now + FADE_MS },
    );
  }
  return next.sort((a, b) => a.from - b.from);
}

/** The marks whose time has come: in, they stay; out, they are gone. */
export function settleMarks(
  marks: readonly SpellMark[],
  now: number,
): SpellMark[] {
  return marks.flatMap((mark): SpellMark[] => {
    if (mark.state === "on" || mark.until > now) return [mark];
    return mark.state === "out" ? [] : [{ ...mark, state: "on" }];
  });
}

/**
 * The parts of a word that each get a wave of their own: a line can break
 * after a hyphen, and a wave is drawn along one line.
 */
export function wavesOf(text: string, from: number): Span[] {
  const parts: Span[] = [];
  let at = from;
  for (const part of text.split(/(?<=-)/)) {
    parts.push({ from: at, to: at + part.length });
    at += part.length;
  }
  return parts;
}
