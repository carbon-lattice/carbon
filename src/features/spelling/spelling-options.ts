import type { SpellLanguage } from "../../workers/spell-messages";
import { createSignal, useSignal } from "../../lib/signal";
import { isWithin, rebase } from "../../lib/paths";
import { readStoredJson, writeStoredJson } from "../../lib/storage";
import { preference } from "../settings/preference";

/**
 * Whether notes are checked for spelling, a module that is off until turned
 * on in the settings: off, no dictionary is read. Its languages and the
 * words added stay for when it is on again.
 */
export const spellingEnabledPreference = preference<boolean>(
  "carbon.spelling.enabled",
  false,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);

/**
 * The notes not checked while the module is on, by path: turned off one by
 * one, from the menu of the note. Kept on this device, not in the note.
 */
export const uncheckedNotesPreference = preference<readonly string[]>(
  "carbon.spelling.uncheckedNotes",
  [],
  (stored) => {
    const listed: unknown = JSON.parse(stored);
    return Array.isArray(listed)
      ? listed.filter((path): path is string => typeof path === "string")
      : undefined;
  },
  (value) => JSON.stringify(value),
);

/** Checks the spelling of the note at `path`, or leaves it alone. */
export function setNoteChecked(path: string, checked: boolean): void {
  const others = uncheckedNotesPreference
    .get()
    .filter((other) => other !== path);
  uncheckedNotesPreference.set(checked ? others : [...others, path]);
}

/** Keeps the choice for the notes of a note or folder moved to `to`. */
export function moveUncheckedNotes(from: string, to: string): void {
  const paths = uncheckedNotesPreference.get();
  if (!paths.some((path) => isWithin(path, from))) return;
  uncheckedNotesPreference.set(
    paths.map((path) => (isWithin(path, from) ? rebase(path, from, to) : path)),
  );
}

/** Whether the note at `path` is checked now: the module is on, and it is. */
export function isNoteChecked(path: string | undefined): boolean {
  return (
    spellingEnabledPreference.get() &&
    (path === undefined || !uncheckedNotesPreference.get().includes(path))
  );
}

/** The same, kept up to date in a component. */
export function useNoteChecked(path: string | undefined): boolean {
  const enabled = spellingEnabledPreference.use();
  const unchecked = uncheckedNotesPreference.use();
  return enabled && (path === undefined || !unchecked.includes(path));
}

export const SPELL_LANGUAGES: readonly SpellLanguage[] = ["en", "pl", "ru"];

/**
 * Without Polish: its dictionary shares an alphabet with the English one,
 * and a slip in an English word may be a word there.
 */
const DEFAULT_LANGUAGES: readonly SpellLanguage[] = ["en", "ru"];

/** The languages checked; a word of another one is left alone. */
export const spellLanguagesPreference = preference<readonly SpellLanguage[]>(
  "carbon.spelling.languages",
  DEFAULT_LANGUAGES,
  (stored) => {
    const listed: unknown = JSON.parse(stored);
    return Array.isArray(listed)
      ? SPELL_LANGUAGES.filter((language) => listed.includes(language))
      : undefined;
  },
  (value) => JSON.stringify(value),
);

/*
 * The words the user added to the dictionary, for every vault. Not a
 * preference: "Reset all settings" does not take away what was typed in.
 */
const KEY = "carbon.spelling.words";
const changes = createSignal();
let words: readonly string[] | null = null;

export const ownWords = {
  get(): readonly string[] {
    if (words === null) {
      const stored = readStoredJson(KEY);
      words = Array.isArray(stored)
        ? stored.filter((word): word is string => typeof word === "string")
        : [];
    }
    return words;
  },
  add(word: string): void {
    if (this.has(word)) return;
    save([...this.get(), word].sort((a, b) => a.localeCompare(b)));
  },
  remove(word: string): void {
    save(this.get().filter((other) => other !== word));
  },
  /** In any case: "carbon" added allows "Carbon" at the start of a line. */
  has(word: string): boolean {
    const lower = word.toLowerCase();
    return this.get().some((own) => own.toLowerCase() === lower);
  },
  subscribe: changes.subscribe,
};

function save(next: readonly string[]): void {
  words = next;
  writeStoredJson(KEY, next);
  changes.notify();
}

export function useOwnWords(): readonly string[] {
  return useSignal(changes, () => ownWords.get());
}
