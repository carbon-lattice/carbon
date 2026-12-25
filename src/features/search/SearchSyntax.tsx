import type { MessageKey } from "../i18n/i18n";
import { useT } from "../i18n/i18n";

/**
 * What a search can ask for besides words: how it is written, as a text of
 * the interface, and what a click starts the query with, the rest being
 * typed after it. Brackets and quotes need not be closed.
 */
const SYNTAX: readonly {
  example: MessageKey;
  meaning: MessageKey;
  start: string;
}[] = [
  { example: "search.op.phrase", meaning: "search.about.phrase", start: '"' },
  { example: "search.op.or", meaning: "search.about.or", start: "" },
  { example: "search.op.not", meaning: "search.about.not", start: "-" },
  { example: "search.op.path", meaning: "search.about.path", start: "path:" },
  { example: "search.op.file", meaning: "search.about.file", start: "file:" },
  { example: "search.op.tag", meaning: "search.about.tag", start: "tag:" },
  {
    example: "search.op.property",
    meaning: "search.about.property",
    start: "[",
  },
  { example: "search.op.line", meaning: "search.about.line", start: "line:(" },
  {
    example: "search.op.section",
    meaning: "search.about.section",
    start: "section:(",
  },
  {
    example: "search.op.task",
    meaning: "search.about.task",
    start: "task-todo:",
  },
  { example: "search.op.regex", meaning: "search.about.regex", start: "/" },
];

/** The syntax of the search, shown while nothing is typed. */
export function SearchSyntax({
  onStart,
}: {
  /** One was clicked: the query starts with this. */
  onStart: (start: string) => void;
}) {
  const t = useT();
  return (
    <ul className="py-1">
      {SYNTAX.map(({ example, meaning, start }) => (
        <li key={example}>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onStart(start)}
            className="flex w-full items-baseline gap-3 px-3 py-1 text-left text-small hover:bg-raise"
          >
            <code className="w-52 shrink-0 font-mono text-fg">
              {t(example)}
            </code>
            <span className="min-w-0 text-muted">{t(meaning)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
