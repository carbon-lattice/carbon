import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { SpellLanguage } from "../../../workers/spell-messages";
import { frontmatterEnd } from "../live-preview/frontmatter-range";

/** A word of the text of a note. */
export interface SpellWord {
  from: number;
  to: number;
  text: string;
  /** The languages it may be of, by its letters. */
  languages: readonly SpellLanguage[];
}

/** What is not prose: code, formulas, addresses, names of notes and tags. */
const NOT_PROSE = new Set([
  "InlineCode",
  "FencedCode",
  "CodeBlock",
  "InlineMath",
  "MathBlock",
  "URL",
  "Autolink",
  "WikiLinkTarget",
  "WikiLinkFragment",
  "Hashtag",
  "BlockId",
  "HTMLTag",
  "HTMLBlock",
  "CommentBlock",
  "Comment",
  "ProcessingInstruction",
  "ProcessingInstructionBlock",
  "Entity",
  "FootnoteReference",
  "FootnoteLabel",
  "LinkLabel",
]);

const WORD = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;

/** The type of a callout, "[!note]-", at the start of a quoted line. */
const CALLOUT = /^[\s>]*\[![\w-]+\]/;

/**
 * The words in the lines of a part of a note that a dictionary can tell
 * about. Left out besides what is not prose: a single letter, a word in
 * capitals or with one inside, as "API" and "iPhone", part of a name with
 * digits or "_" in it, a word with a mark inside, and words in letters
 * that no language with a dictionary has.
 */
export function wordsIn(
  state: EditorState,
  from: number,
  to: number,
): SpellWord[] {
  const start = state.doc.lineAt(from).from;
  const end = state.doc.lineAt(to).to;
  const skipped: { from: number; to: number }[] = [];
  const frontmatter = frontmatterEnd(state);
  if (frontmatter !== null) skipped.push({ from: 0, to: frontmatter });
  syntaxTree(state).iterate({
    from: start,
    to: end,
    enter({ name, from, to }) {
      if (!NOT_PROSE.has(name)) return;
      skipped.push({ from, to });
      return false;
    },
  });

  const found: SpellWord[] = [];
  let next = 0;
  for (let at = start; at <= end;) {
    const line = state.doc.lineAt(at);
    at = line.to + 1;
    const callout = CALLOUT.exec(line.text)?.[0].length ?? 0;
    for (const match of line.text.matchAll(WORD)) {
      const text = match[0];
      const from = line.from + match.index;
      const to = from + text.length;
      while (next < skipped.length && skipped[next]!.to <= from) next++;
      const skip = skipped[next];
      if (skip !== undefined && skip.from < to) continue;
      if (match.index < callout) continue;
      const languages = languagesOf(text);
      if (languages === null || !isPlain(text)) continue;
      const before = line.text.slice(0, match.index);
      const after = line.text.slice(match.index + text.length);
      if (/[\p{L}\p{N}_][*_~=]*$/u.test(before.slice(-8))) continue;
      if (/^[*_~=]*[\p{L}\p{N}_]/u.test(after.slice(0, 8))) continue;
      found.push({ from, to, text, languages });
    }
  }
  return found;
}

const LATIN: readonly SpellLanguage[] = ["en", "pl"];
const POLISH: readonly SpellLanguage[] = ["pl"];
const CYRILLIC: readonly SpellLanguage[] = ["ru"];

function languagesOf(word: string): readonly SpellLanguage[] | null {
  if (/^[a-z'’-]+$/i.test(word)) return LATIN;
  if (/^[a-ząćęłńóśźż'’-]+$/i.test(word)) return POLISH;
  if (/^[а-яё'’-]+$/i.test(word)) return CYRILLIC;
  return null;
}

/** Written as a word: "word", "Word", "Well-Known", not "API", "iPhone". */
function isPlain(word: string): boolean {
  return (
    word.length > 1 &&
    word.split(/['’-]/).every((part) => part.slice(1) === lowerTail(part))
  );
}

const lowerTail = (part: string) => part.slice(1).toLowerCase();
