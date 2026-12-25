import type { IndexStore } from "../index/index-store";
import { matchKey } from "../links/resolve";
import type { NoteAlias, NotePath, SearchHit } from "../types";
import { mapPool } from "../util/pool";
import {
  indexQuery,
  isLookedUp,
  type IndexFilter,
  type LookedUp,
  type SearchSort,
} from "./filter";
import { firstMatch } from "./locate";
import type { MarkedText } from "./marks";
import { propertyTest } from "./properties";
import {
  isAll,
  isAny,
  isNot,
  neededText,
  parseQuery,
  wantedLeaves,
  type Condition,
  type PropertyCondition,
  type Query,
  type SourceCondition,
} from "./query";
import { snippetAt, sourceFinder } from "./source";
import { TitleMatcher, type TitleHit } from "./titles";
import type { TreeNode } from "../vault/tree";

/** What `Search` needs from the vault. */
export interface SearchContext {
  /** The index once it is open; rejects if there is none. */
  index(): Promise<IndexStore>;
  /** `Notes.read`. */
  read(path: NotePath): Promise<string>;
  /** `Vault.tree`: the same array until something changes. */
  tree(): Promise<readonly TreeNode[]>;
}

export interface SearchOptions {
  /** The most hits to return, the best ones. */
  limit?: number;
}

export interface QueryOptions extends SearchOptions {
  /** The order of the hits: the most relevant first, unless given. */
  sort?: SearchSort;
  /**
   * Whether the answer is not wanted any more, such as when the user
   * typed on. A search that reads notes stops then, with no hits.
   */
  isStale?: () => boolean;
}

export interface TitleOptions extends SearchOptions {
  /**
   * Notes to offer while nothing is typed, such as the recent ones: the
   * ones that still exist are the hits, in this order.
   */
  recent?: readonly NotePath[];
}

/**
 * Enough for a list to scroll through; the best hits come first. Each hit
 * costs its snippet and highlights, about 0.2 ms in a 10k-note vault: 50
 * keep a search well inside its 50 ms budget, 100 did not (C-602).
 */
const DEFAULT_LIMIT = 50;
/** A quick switcher shows a short list: past that, the user types on. */
const DEFAULT_TITLE_LIMIT = 50;
/** Notes read at the same time by a search in their Markdown. */
const READ_CONCURRENCY = 32;

/**
 * Full-text search over the titles and bodies of notes, answered from the
 * index (ARCHITECTURE.md, section 6). During the startup scan it may miss
 * notes the scan has not reached yet.
 */
export class Search {
  private readonly matcher = new TitleMatcher();
  /** The aliases of the notes, as the index had them when last read. */
  private aliases: readonly NoteAlias[] = [];
  /** The aliases being read again, if they are. */
  private loading: Promise<void> | null = null;

  constructor(private readonly context: SearchContext) {}

  /**
   * Reads the aliases of the notes from the index again, for `titles`.
   * The vault calls it once the index is open and whenever it changes,
   * so the quick switcher never waits for the index to open, and a query
   * costs no read of it. Until the first read, titles alone match.
   */
  indexChanged(): void {
    const load: Promise<void> = this.context
      .index()
      .then((index) => index.aliases())
      .then(
        (aliases) => {
          // A newer read may have started meanwhile: it has the last word.
          if (this.loading !== load) return;
          this.aliases = aliases;
          this.loading = null;
        },
        () => {
          if (this.loading === load) this.loading = null;
        },
      );
    this.loading = load;
  }

  /**
   * The notes that `text` asks for (`parseQuery`), the best first: a word
   * in the title counts for more than one in the body. Words are found by
   * their start, whatever the case. Empty if `text` asks for nothing.
   *
   * Answered from the index, but for `line:`, `section:`, `task:` and
   * regular expressions: those read the notes that may fit, all of them if
   * nothing else narrows the search. Rejects a regular expression that is
   * not valid with a `VaultError`.
   */
  async query(text: string, options: QueryOptions = {}): Promise<SearchHit[]> {
    const query = parseQuery(text);
    if (query === null) return [];
    const index = await this.context.index();
    const lookup = new Lookup(query, index, this.context, options.isStale);
    const answers = await lookup.answers();
    if (options.isStale?.() === true) return [];
    const hits = await index.search(
      indexQuery(query, (condition) => answers.get(condition) ?? null),
      options.limit ?? DEFAULT_LIMIT,
      options.sort,
    );
    return hits.map((hit) => {
      const found = lookup.snippets.get(hit.path);
      if (found === undefined) return hit;
      return { ...hit, snippet: found.text, snippetMatches: found.matches };
    });
  }

  /**
   * The notes whose titles or aliases match `text` fuzzily, the best
   * first: for a quick switcher (`TitleMatcher`). Works from the vault
   * tree, so it needs no index and knows a new note at once; the aliases
   * come from the index (`indexChanged`). While `text` is blank, the
   * notes of `options.recent` that exist, else nothing.
   */
  async titles(text: string, options: TitleOptions = {}): Promise<TitleHit[]> {
    const tree = await this.context.tree();
    const limit = options.limit ?? DEFAULT_TITLE_LIMIT;
    if (text.trim() === "") {
      return this.matcher.existing(tree, options.recent ?? [], limit);
    }
    // A read under way is one query of the index that is already open.
    if (this.loading !== null) await this.loading;
    return this.matcher.match(tree, text, limit, this.aliases);
  }

  /**
   * Where to open the note at `path` for a hit of `text`: the offset of
   * the first word of the body that the search matched (`firstMatch`), or
   * `null` to open it at the top. Rejects if the note cannot be read.
   */
  async locate(path: NotePath, text: string): Promise<number | null> {
    return firstMatch(await this.context.read(path), text);
  }
}

/**
 * Looks up what the index cannot answer in its query (`LookedUp`): each
 * condition becomes a filter that it can.
 */
class Lookup {
  /** The line each note was found by, to show in place of the index's. */
  readonly snippets = new Map<NotePath, MarkedText>();
  private readonly found = new Map<LookedUp, IndexFilter>();

  constructor(
    private readonly query: Query,
    private readonly index: IndexStore,
    private readonly context: SearchContext,
    private readonly isStale: () => boolean = () => false,
  ) {}

  async answers(): Promise<ReadonlyMap<LookedUp, IndexFilter>> {
    const conditions = leavesOf(this.query).filter(isLookedUp);
    // The properties first: they narrow down which notes are read.
    for (const condition of conditions) {
      if (isProperty(condition)) {
        this.found.set(condition, await this.property(condition));
      }
    }
    const shown = new Set(wantedLeaves(this.query));
    // Made before any note is read: a bad expression fails at once.
    const searches = conditions.flatMap((condition) =>
      isProperty(condition)
        ? []
        : [{ condition, find: sourceFinder(condition) }],
    );
    for (const { condition, find } of searches) {
      if (this.isStale()) break;
      const paths: NotePath[] = [];
      const notes = await this.candidates(condition);
      await mapPool(notes, READ_CONCURRENCY, async (path) => {
        if (this.isStale()) return;
        let text: string;
        try {
          text = await this.context.read(path);
        } catch {
          // Gone since it was indexed.
          return;
        }
        const range = find(text);
        if (range === null) return;
        paths.push(path);
        if (shown.has(condition) && !this.snippets.has(path)) {
          this.snippets.set(path, snippetAt(text, range));
        }
      });
      this.found.set(condition, { oneOf: paths });
    }
    return this.found;
  }

  /**
   * The notes that `condition` may be true of and that the rest of the
   * query does not rule out, as far as it is known.
   */
  private candidates(condition: SourceCondition): Promise<NotePath[]> {
    const { match, filters } = indexQuery(
      this.query,
      (other) => this.found.get(other) ?? null,
    );
    const text =
      "regex" in condition
        ? null
        : "line" in condition
          ? condition.line
          : "section" in condition
            ? condition.section
            : condition.text;
    const needed = text === null ? null : neededText(text);
    if (needed !== null) {
      const own = indexQuery(needed, () => null);
      if (own.match !== null) filters.push({ match: own.match });
    }
    return this.index.matching({ match, filters });
  }

  private async property({
    property,
    value,
  }: PropertyCondition): Promise<IndexFilter> {
    const key = matchKey(property);
    const test = value === null ? () => true : propertyTest(value);
    // These two are kept apart from the other properties.
    if (key === "tags" || key === "tag") {
      return {
        tagStart: value === null ? "" : matchKey(value.replace(/^#/, "")),
      };
    }
    if (key === "aliases" || key === "alias") {
      const aliases = await this.index.aliases();
      return {
        oneOf: aliases.filter((a) => test(a.alias)).map((a) => a.path),
      };
    }
    const keys = (await this.index.propertyKeys()).filter(
      (known) => matchKey(known) === key,
    );
    if (value === null) return { keys, values: null };
    const values = await this.index.propertyValues(keys);
    return { keys, values: values.filter((json) => test(JSON.parse(json))) };
  }
}

function isProperty(condition: LookedUp): condition is PropertyCondition {
  return "property" in condition;
}

/** Every condition of a query, those it excludes too. */
function leavesOf(query: Query): Condition[] {
  if (isAll(query)) return query.all.flatMap(leavesOf);
  if (isAny(query)) return query.any.flatMap(leavesOf);
  return isNot(query) ? leavesOf(query.not) : [query];
}
