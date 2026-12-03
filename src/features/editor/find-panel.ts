/*
 * The panel of find and replace at the top of a note: its fields, the
 * count of matches, the toggles and the buttons.
 */
import {
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  replaceAll,
  replaceNext,
  SearchQuery,
  setSearchQuery,
} from "@codemirror/search";
import type { EditorState } from "@codemirror/state";
import {
  EditorView,
  runScopeHandlers,
  type Panel,
  type ViewUpdate,
} from "@codemirror/view";
import { t } from "../i18n/i18n";
import { scrollParentOf } from "./glide";
import { runAsLatin } from "./layout-keys";
import { button, el, input, textButton, toggle } from "./widget-dom";
import { COUNT_LIMIT, countMatches, firstMatch } from "./find-matches";

/** The open panel of each editor, so Ctrl+H can show its replace row. */
export const panels = new WeakMap<EditorView, FindPanel>();

/** Room between the box and the edges of the note, in pixels. */
const EDGE = 12;

/** The scrollbar of the note is drawn over its right edge. */
const SCROLLBAR = 12;

export class FindPanel implements Panel {
  readonly dom: HTMLElement;
  readonly top = true;
  private readonly find: HTMLInputElement;
  private readonly replace: HTMLInputElement;
  private readonly count: HTMLElement;
  private readonly field: HTMLElement;
  private readonly expander: HTMLButtonElement;
  private readonly toggles: Record<Toggle, HTMLButtonElement>;
  private readonly needQuery: HTMLButtonElement[];
  /**
   * Where typing in the find field looks for the first match from: the
   * selection, so typing on keeps to the match it is at.
   */
  private origin: number;
  /** Keeps the box in the corner of the note as the layout changes. */
  private placing: ResizeObserver | null = null;
  private readonly place = () => this.placeInCorner();

  constructor(private readonly view: EditorView) {
    const query = getSearchQuery(view.state);
    this.origin = view.state.selection.main.from;

    this.find = input({
      "aria-label": t("find.find"),
      placeholder: t("find.find"),
      // `openSearchPanel` focuses the field with this attribute.
      "main-field": "true",
    });
    this.find.value = query.search;
    this.find.addEventListener("input", () => this.commit(true));
    this.find.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      (event.shiftKey ? findPrevious : findNext)(view);
    });

    this.replace = input({
      "aria-label": t("find.replace"),
      placeholder: t("find.replace"),
      class: "cb-find-replace",
    });
    this.replace.value = query.replace;
    this.replace.addEventListener("input", () => this.commit(false));
    this.replace.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      (event.ctrlKey || event.metaKey ? replaceAll : replaceNext)(view);
    });

    this.toggles = {
      caseSensitive: toggle("Aa", t("find.matchCase"), query.caseSensitive),
      wholeWord: toggle("W", t("find.wholeWord"), query.wholeWord),
      regexp: toggle(".*", t("find.regexp"), query.regexp),
    };
    for (const button of Object.values(this.toggles)) {
      button.addEventListener("click", () => {
        const on = button.getAttribute("aria-pressed") !== "true";
        button.setAttribute("aria-pressed", String(on));
        this.commit(true);
      });
    }

    this.count = el("span", { class: "cb-find-count", "aria-live": "polite" });
    const previous = button(ARROW_UP, t("find.previous"), () =>
      findPrevious(view),
    );
    const next = button(ARROW_DOWN, t("find.next"), () => findNext(view));
    const replaceOne = textButton(
      t("find.replace"),
      t("find.replaceHint"),
      () => replaceNext(view),
    );
    const replaceEvery = textButton(
      t("find.replaceAll"),
      t("find.replaceAllHint"),
      () => replaceAll(view),
    );
    this.needQuery = [previous, next, replaceOne, replaceEvery];
    const close = button(CLOSE, t("common.closeEscape"), () =>
      closeSearchPanel(view),
    );
    this.expander = button(CHEVRON, t("find.toggleReplace"), () =>
      this.expand(!this.expanded, false),
    );
    this.expander.classList.add("cb-find-expand");
    this.expander.setAttribute("aria-expanded", "false");

    this.field = el("div", { class: "cb-find-field" }, [
      this.find,
      ...Object.values(this.toggles),
    ]);
    this.dom = el(
      "div",
      { class: "cb-find", role: "search", "aria-label": t("find.label") },
      [
        this.expander,
        this.field,
        el("div", { class: "cb-find-row" }, [
          this.count,
          previous,
          next,
          close,
        ]),
        el("div", { class: "cb-find-replace-row" }, [this.replace]),
        el("div", { class: "cb-find-row cb-find-replace-row" }, [
          replaceOne,
          replaceEvery,
        ]),
      ],
    );
    panels.set(view, this);
    // Escape, F3 and Ctrl+G work in the panel as in the text.
    this.dom.addEventListener("keydown", (event) => {
      if (runScopeHandlers(view, event, "search-panel")) {
        event.preventDefault();
      } else {
        // Ctrl+G and the like on any layout, as in the text.
        runAsLatin(view, event, "search-panel");
      }
    });
    this.showCount(view.state);
  }

  mount() {
    this.find.select();
    this.placeInCorner();
    const scroller = scrollParentOf(this.view.dom);
    // The note grows, shrinks and moves with the panels around it and
    // the alerts above it; all of these change the size of its scroll.
    this.placing = new ResizeObserver(this.place);
    if (scroller !== null) this.placing.observe(scroller);
    window.addEventListener("resize", this.place);
  }

  destroy() {
    this.placing?.disconnect();
    window.removeEventListener("resize", this.place);
    if (panels.get(this.view) === this) panels.delete(this.view);
  }

  private get expanded(): boolean {
    return this.dom.classList.contains("cb-find-expanded");
  }

  /** Shows or hides the replace row; `focus` puts the focus in it. */
  expand(on: boolean, focus: boolean) {
    this.dom.classList.toggle("cb-find-expanded", on);
    this.expander.setAttribute("aria-expanded", String(on));
    if (on && focus) {
      this.replace.focus();
      this.replace.select();
    } else if (!on && this.dom.contains(document.activeElement)) {
      this.find.focus();
    }
  }

  /**
   * Fixed to the top right corner of the area the note scrolls in, not to
   * the text: it stays in place while the note scrolls under it.
   */
  private placeInCorner() {
    const scroller = scrollParentOf(this.view.dom);
    if (scroller === null) return;
    const area = scroller.getBoundingClientRect();
    const { style } = this.dom;
    style.top = `${area.top + EDGE}px`;
    style.right = `${window.innerWidth - area.right + EDGE + SCROLLBAR}px`;
    style.setProperty(
      "--cb-find-room",
      `${Math.max(0, area.width - 2 * EDGE - SCROLLBAR)}px`,
    );
  }

  update(update: ViewUpdate) {
    const query = getSearchQuery(update.state);
    const queryChanged = !query.eq(getSearchQuery(update.startState));
    if (queryChanged) this.show(query);
    if (update.selectionSet) this.origin = update.state.selection.main.from;
    if (queryChanged || update.docChanged || update.selectionSet) {
      this.showCount(update.state);
    }
  }

  /** Puts a query set from outside, such as by Ctrl+F on a word, in the fields. */
  private show(query: SearchQuery) {
    if (this.find.value !== query.search) this.find.value = query.search;
    if (this.replace.value !== query.replace) {
      this.replace.value = query.replace;
    }
    for (const [name, button] of entries(this.toggles)) {
      button.setAttribute("aria-pressed", String(query[name]));
    }
  }

  /**
   * Makes the fields the search query. With `go`, also selects the first
   * match from `origin`, so the text follows what is typed.
   */
  private commit(go: boolean) {
    const pressed = (name: Toggle) =>
      this.toggles[name].getAttribute("aria-pressed") === "true";
    const query = new SearchQuery({
      search: this.find.value,
      replace: this.replace.value,
      caseSensitive: pressed("caseSensitive"),
      wholeWord: pressed("wholeWord"),
      regexp: pressed("regexp"),
    });
    const { state } = this.view;
    if (query.eq(getSearchQuery(state))) return;
    const match =
      go && query.valid ? firstMatch(state, query, this.origin) : null;
    this.view.dispatch({
      effects: [
        setSearchQuery.of(query),
        ...(match === null
          ? []
          : [EditorView.scrollIntoView(match.from, { y: "center" })]),
      ],
      selection:
        match === null ? undefined : { anchor: match.from, head: match.to },
    });
  }

  private showCount(state: EditorState) {
    const query = getSearchQuery(state);
    const invalid = String(query.search !== "" && !query.valid);
    this.find.setAttribute("aria-invalid", invalid);
    this.field.dataset.invalid = invalid;
    const { total, current } = query.valid
      ? countMatches(state, query)
      : { total: 0, current: null };
    for (const button of this.needQuery) button.disabled = total === 0;
    // Nothing to find yet counts as no matches: the place is never empty.
    this.count.textContent =
      query.search === ""
        ? t("find.none")
        : !query.valid
          ? t("find.invalid")
          : total === 0
            ? t("find.none")
            : t("find.count", {
                current: current ?? "?",
                total: total >= COUNT_LIMIT ? `${COUNT_LIMIT}+` : total,
              });
  }
}

type Toggle = "caseSensitive" | "wholeWord" | "regexp";

/** The icons of the buttons: 16 by 16 outlines, as elsewhere in the app. */
const ARROW_UP = '<path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/>';

const ARROW_DOWN = '<path d="M8 3v10M3.5 8.5 8 13l4.5-4.5"/>';

const CLOSE = '<path d="M4 4l8 8M12 4l-8 8"/>';

const CHEVRON = '<path d="M6 3.5 10.5 8 6 12.5"/>';

function entries<K extends string, V>(record: Record<K, V>): [K, V][] {
  return Object.entries(record) as [K, V][];
}
