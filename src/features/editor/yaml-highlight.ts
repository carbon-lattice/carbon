/** What a piece of a line of YAML is, for its color. */
export type YamlToken =
  "fence" | "key" | "punct" | "string" | "atom" | "link" | "comment";

export interface YamlSpan {
  from: number;
  to: number;
  token: YamlToken;
}

const FENCE = /^(---|\.\.\.)[ \t]*$/;
/** Indent, list dashes, a key and its colon. */
const LEAD =
  /^(\s*)((?:-(?:\s+|$))*)(?:([^\s#:'"\-[\]{},][^:#]*?|"[^"]*"|'[^']*')(\s*)(:)(?=\s|$))?/;
const ATOM =
  /^(?:true|false|yes|no|on|off|null|~|[-+]?(?:\d[\d_]*(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?|\d{4}-\d{2}-\d{2}(?:[Tt ][\d:.]+(?:Z|[-+]\d{2}:?\d{2})?)?)$/i;
const WIKI_LINK = /\[\[[^\]\n]*\]\]/g;

/**
 * The pieces of one line of frontmatter to color, by position in the
 * line, in order: keys, the marks between them (":", "-", brackets),
 * strings and other values (numbers, dates, true, null), wiki links in
 * values, and comments. Read line by line with patterns, not parsed:
 * enough for the flat YAML of properties, and plain text past what it
 * knows.
 */
export function highlightYamlLine(text: string): YamlSpan[] {
  if (FENCE.test(text)) return [{ from: 0, to: text.length, token: "fence" }];
  const spans: YamlSpan[] = [];
  const lead = LEAD.exec(text);
  let at = 0;
  if (lead !== null) {
    at = lead[1].length;
    const dashes = lead[2];
    for (let i = 0; i < dashes.length; i++) {
      if (dashes[i] === "-") {
        spans.push({ from: at + i, to: at + i + 1, token: "punct" });
      }
    }
    at += dashes.length;
    if (lead[3] !== undefined) {
      spans.push({ from: at, to: at + lead[3].length, token: "key" });
      at += lead[3].length + lead[4].length;
      spans.push({ from: at, to: at + 1, token: "punct" });
      at += 1;
    }
  }
  const comment = commentStart(text, at);
  value(text, at, comment, spans);
  if (comment < text.length) {
    spans.push({ from: comment, to: text.length, token: "comment" });
  }
  return spans;
}

/** Where a comment starts: "#" after a space, out of quotes. */
function commentStart(text: string, from: number): number {
  let quote: string | null = null;
  for (let i = from; i < text.length; i++) {
    const char = text[i];
    if (quote !== null) {
      if (char === "\\" && quote === '"') i++;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "#" && (i === 0 || /\s/.test(text[i - 1]))) {
      return i;
    }
  }
  return text.length;
}

/** The value between `from` and `to`: a scalar, or a list in brackets. */
function value(text: string, from: number, to: number, spans: YamlSpan[]) {
  let start = from;
  for (let i = from; i <= to; i++) {
    const char = i < to ? text[i] : "";
    if (char === '"' || char === "'") {
      const end = closing(text, i, to);
      scalar(text, start, i, spans);
      withLinks(text, i, end, "string", spans);
      i = end - 1;
      start = end;
    } else if (i === to || "[]{},".includes(char)) {
      // A "[[" opens a wiki link, not a list.
      if (char === "[" && text[i + 1] === "[" && i + 1 < to) {
        const end = text.indexOf("]]", i);
        if (end !== -1 && end + 2 <= to) {
          i = end + 1;
          continue;
        }
      }
      scalar(text, start, i, spans);
      if (i < to) spans.push({ from: i, to: i + 1, token: "punct" });
      start = i + 1;
    }
  }
}

/** Past the quote that closes the one at `from`, or `to`. */
function closing(text: string, from: number, to: number): number {
  const quote = text[from];
  for (let i = from + 1; i < to; i++) {
    if (quote === '"' && text[i] === "\\") i++;
    else if (text[i] === quote) return i + 1;
  }
  return to;
}

/** An unquoted value: a number, date or the like, or text with links. */
function scalar(text: string, from: number, to: number, spans: YamlSpan[]) {
  const raw = text.slice(from, to);
  const trimmed = raw.trim();
  if (trimmed === "") return;
  const start = from + raw.indexOf(trimmed);
  if (trimmed === "|" || trimmed === ">" || /^[|>][-+]?\d?$/.test(trimmed)) {
    spans.push({ from: start, to: start + trimmed.length, token: "punct" });
    return;
  }
  if (ATOM.test(trimmed)) {
    spans.push({ from: start, to: start + trimmed.length, token: "atom" });
    return;
  }
  withLinks(text, start, start + trimmed.length, null, spans);
}

/**
 * The text between `from` and `to` as `token` (or left plain, `null`),
 * the wiki links in it as links.
 */
function withLinks(
  text: string,
  from: number,
  to: number,
  token: YamlToken | null,
  spans: YamlSpan[],
) {
  let at = from;
  for (const match of text.slice(from, to).matchAll(WIKI_LINK)) {
    const start = from + match.index;
    if (token !== null && start > at)
      spans.push({ from: at, to: start, token });
    at = start + match[0].length;
    spans.push({ from: start, to: at, token: "link" });
  }
  if (token !== null && to > at) spans.push({ from: at, to, token });
}
