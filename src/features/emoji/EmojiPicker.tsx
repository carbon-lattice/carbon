import { Popover } from "@base-ui/react/popover";
import { EditorView } from "@codemirror/view";
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useLanguage, useT, type MessageKey } from "../i18n/i18n";
import { holdSelection } from "../editor/held-selection";
import { matchesShortcut } from "../shortcuts/shortcuts";
import { Tooltip } from "../../ui/Tooltip";
import { setEmojiPickerOpener } from "./open-emoji-picker";
import {
  loadEmojis,
  recentEmojisPreference,
  rememberEmoji,
} from "./emoji-data";
import {
  EMOJI_GROUPS,
  searchEmojis,
  type Emoji,
  type EmojiGroup,
} from "./emoji-search";

/*
 * An emoji picker of our own, in place of the one of GTK that WebKitGTK
 * opened on Ctrl+. (`useEmojiChooserGuard` keeps that one shut). Its
 * shortcut, Ctrl+. by default, or the context menu of the note open it at
 * the cursor of the note, or under the text field being typed in; the
 * emoji picked goes where the cursor was. A click or Enter puts it there
 * and shuts the panel; with Shift the panel stays, for more.
 */

/** Where the emoji goes: the editor of a note or a cell, or a text field. */
type Target =
  | { kind: "editor"; view: EditorView }
  | {
      kind: "field";
      element: HTMLInputElement | HTMLTextAreaElement;
      start: number;
      end: number;
    };

const TEXT_INPUTS = new Set(["text", "search", "url", "email", ""]);

/** What has the focus, if an emoji can be typed into it. */
function findTarget(): Target | null {
  const element = document.activeElement;
  if (
    (element instanceof HTMLInputElement &&
      TEXT_INPUTS.has(element.type) &&
      !element.readOnly &&
      !element.disabled) ||
    (element instanceof HTMLTextAreaElement &&
      !element.readOnly &&
      !element.disabled)
  ) {
    return {
      kind: "field",
      element,
      start: element.selectionStart ?? element.value.length,
      end: element.selectionEnd ?? element.value.length,
    };
  }
  const editor = element?.closest<HTMLElement>(".cm-editor");
  const view = editor ? EditorView.findFromDOM(editor) : null;
  if (view === null || !view.hasFocus || view.state.readOnly) return null;
  return { kind: "editor", view };
}

/** Where the panel opens from: the cursor, or the field. */
function anchorOf(target: Target): DOMRect {
  if (target.kind === "field") return target.element.getBoundingClientRect();
  const { view } = target;
  const caret = view.coordsAtPos(view.state.selection.main.head);
  if (caret === null) return view.contentDOM.getBoundingClientRect();
  return new DOMRect(caret.left, caret.top, 1, caret.bottom - caret.top);
}

/**
 * Types `text` where the cursor of `target` was, as if typed there, and
 * gives the focus back to it, unless the panel stays open (`stay`). Gives
 * the target with its cursor after the text.
 */
function insert(target: Target, text: string, stay: boolean): Target {
  if (target.kind === "editor") {
    const { view } = target;
    if (!stay) view.focus();
    view.dispatch({
      ...view.state.replaceSelection(text),
      scrollIntoView: true,
      userEvent: "input.type",
    });
    return target;
  }
  const { element, start, end } = target;
  const after = {
    ...target,
    start: start + text.length,
    end: start + text.length,
  };
  if (!stay) {
    element.focus();
    element.setSelectionRange(start, end);
    // As typed: the field's own undo has it, and React hears of it.
    if (document.execCommand("insertText", false, text)) return after;
  }
  // Without the focus: React hears of it as of typing all the same.
  element.setRangeText(text, start, end, "end");
  element.dispatchEvent(new Event("input", { bubbles: true }));
  return after;
}

/** Gives the focus back where it was, the selection of a field too. */
function refocus(target: Target): void {
  if (target.kind === "editor") target.view.focus();
  else {
    target.element.focus();
    target.element.setSelectionRange(target.start, target.end);
  }
}

/**
 * The area the panel keeps to: the note it types into, in the part of it
 * in view, so it does not cover the panels beside it. A cell of a table
 * is an editor in the one of the note: the outermost is taken.
 */
function boundaryOf(target: Target): Element | undefined {
  if (target.kind === "field") return undefined;
  let editor: Element = target.view.dom;
  for (
    let outer = editor.parentElement?.closest(".cm-editor");
    outer;
    outer = outer.parentElement?.closest(".cm-editor")
  ) {
    editor = outer;
  }
  return editor.querySelector(":scope > .cm-scroller") ?? editor;
}

/** The emoji picker: mount it once; its shortcut opens it. */
export function EmojiPicker() {
  const [open, setOpen] = useState<{
    target: Target;
    anchor: DOMRect;
    boundary: Element | undefined;
  } | null>(null);

  useEffect(() => {
    function show(target: Target) {
      // The note shows its cursor and selection while the panel has the
      // focus, where the emoji will go (`heldSelection`).
      if (target.kind === "editor") holdSelection(target.view, true);
      setOpen({
        target,
        anchor: anchorOf(target),
        boundary: boundaryOf(target),
      });
    }
    setEmojiPickerOpener((view) => show({ kind: "editor", view }));
    function onKeyDown(event: KeyboardEvent) {
      if (!matchesShortcut(event, "emoji.open")) return;
      const target = findTarget();
      if (target === null) return;
      event.preventDefault();
      event.stopPropagation();
      show(target);
    }
    // Capture: the shortcut is taken before the focused element sees it.
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      setEmojiPickerOpener(null);
    };
  }, []);

  function close() {
    if (open === null) return;
    setOpen(null);
    refocus(open.target);
  }

  /** Puts `emoji` in; `stay`, with Shift, keeps the panel open for more. */
  function pick(emoji: string, stay: boolean) {
    if (open === null) return;
    rememberEmoji(emoji);
    const target = insert(open.target, emoji, stay);
    if (stay) setOpen({ ...open, target });
    else setOpen(null);
  }

  const anchor = open?.anchor;
  return (
    <Popover.Root
      open={open !== null}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <Popover.Portal>
        <Popover.Positioner
          anchor={
            anchor === undefined
              ? null
              : { getBoundingClientRect: () => anchor }
          }
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          collisionBoundary={open?.boundary ?? "clipping-ancestors"}
          // Above the dialogs: their fields take emoji too.
          className="z-60 outline-none"
        >
          <Popover.Popup
            finalFocus={false}
            className="origin-(--transform-origin) rounded-lg border border-line bg-bg text-ui text-fg shadow-dialog outline-none transition-[opacity,scale] duration-100 ease-out select-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
            // Escape shuts the panel, not what is under it as well.
            onKeyDown={(event) => {
              if (event.key === "Escape") event.stopPropagation();
            }}
          >
            {open !== null && <EmojiPanel onPick={pick} />}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** How many emoji a row of the grid holds. */
const COLUMNS = 9;

const GROUP_LABELS: Record<EmojiGroup, MessageKey> = {
  0: "emoji.group.smileys",
  1: "emoji.group.people",
  3: "emoji.group.animals",
  4: "emoji.group.food",
  5: "emoji.group.travel",
  6: "emoji.group.activities",
  7: "emoji.group.objects",
  8: "emoji.group.symbols",
  9: "emoji.group.flags",
};

/** The emoji on the tab of each group. */
const GROUP_ICONS: Record<EmojiGroup | "recent", string> = {
  recent: "🕘",
  0: "😀",
  1: "👋",
  3: "🐻",
  4: "🍎",
  5: "✈️",
  6: "⚽",
  7: "💡",
  8: "🔣",
  9: "🏁",
};

interface Section {
  id: EmojiGroup | "recent";
  title: string;
  emojis: readonly { unicode: string; label: string }[];
}

function EmojiPanel({
  onPick,
}: {
  onPick: (emoji: string, stay: boolean) => void;
}) {
  const t = useT();
  const language = useLanguage();
  // As they were when it opened: an emoji picked with Shift would move to
  // the front and shift every emoji under the pointer.
  const [recent] = useState(() => recentEmojisPreference.get());
  const [emojis, setEmojis] = useState<readonly Emoji[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  /** The emoji the keys act on and the bar below names, by its place. */
  const [highlight, setHighlight] = useState(0);
  const [current, setCurrent] = useState<Section["id"]>("recent");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stale = false;
    loadEmojis(language).then(
      (found) => {
        if (!stale) setEmojis(found);
      },
      () => {
        if (!stale) setFailed(true);
      },
    );
    return () => {
      stale = true;
    };
  }, [language]);

  const sections = useMemo<Section[]>(() => {
    if (emojis === null) return [];
    if (query.trim() !== "") {
      return [{ id: 0, title: "", emojis: searchEmojis(emojis, query) }];
    }
    const byUnicode = new Map(emojis.map((emoji) => [emoji.unicode, emoji]));
    const list: Section[] = [];
    if (recent.length > 0) {
      list.push({
        id: "recent",
        title: t("emoji.recent"),
        emojis: recent.map(
          (unicode) => byUnicode.get(unicode) ?? { unicode, label: unicode },
        ),
      });
    }
    for (const group of EMOJI_GROUPS) {
      list.push({
        id: group,
        title: t(GROUP_LABELS[group]),
        emojis: emojis.filter((emoji) => emoji.group === group),
      });
    }
    return list;
  }, [emojis, query, recent, t]);

  /** Every emoji shown, in order, for the keys. */
  const flat = useMemo(() => sections.flatMap((s) => s.emojis), [sections]);
  const shown = flat[Math.min(highlight, flat.length - 1)];
  const searching = query.trim() !== "";

  /** Whether the highlight was moved by the keys, so it is scrolled to. */
  const byKeys = useRef(false);

  // The highlight is put on the button itself, not drawn by React: the
  // grid holds some two thousand of them, too many to draw again as the
  // mouse moves. The one the keys move to stays in sight.
  useEffect(() => {
    const box = scroller.current;
    if (box === null) return;
    box
      .querySelector("[data-highlighted]")
      ?.removeAttribute("data-highlighted");
    const button = box.querySelector(`[data-index="${highlight}"]`);
    button?.setAttribute("data-highlighted", "");
    if (byKeys.current) button?.scrollIntoView({ block: "nearest" });
    byKeys.current = false;
  }, [highlight, sections]);

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -COLUMNS,
      ArrowDown: COLUMNS,
    };
    const move = moves[event.key];
    if (move !== undefined && flat.length > 0) {
      event.preventDefault();
      byKeys.current = true;
      setHighlight((at) => Math.min(flat.length - 1, Math.max(0, at + move)));
    } else if (event.key === "Enter" && shown !== undefined) {
      event.preventDefault();
      onPick(shown.unicode, event.shiftKey);
    }
  }

  /** The emoji button an event of the grid came from, by its place. */
  function indexOf(target: EventTarget): number | null {
    const button = (target as Element).closest<HTMLElement>("[data-index]");
    return button === null ? null : Number(button.dataset.index);
  }

  /** Marks the tab of the group at the top of the list as it scrolls. */
  function onScroll() {
    const box = scroller.current;
    if (box === null || searching) return;
    let at: Section["id"] = sections[0]?.id ?? "recent";
    for (const element of box.querySelectorAll<HTMLElement>("[data-section]")) {
      if (element.offsetTop - box.offsetTop <= box.scrollTop + 8) {
        at =
          element.dataset.section === "recent"
            ? "recent"
            : (Number(element.dataset.section) as EmojiGroup);
      }
    }
    setCurrent(at);
  }

  function goTo(id: Section["id"]) {
    const box = scroller.current;
    const element = box?.querySelector<HTMLElement>(`[data-section="${id}"]`);
    if (!box || !element) return;
    box.scrollTop = element.offsetTop - box.offsetTop;
    setCurrent(id);
  }

  return (
    <div className="flex w-80 flex-col">
      <div className="p-2 pb-1.5">
        <input
          autoFocus
          type="search"
          value={query}
          placeholder={t("emoji.search")}
          aria-label={t("emoji.search")}
          spellCheck={false}
          className="h-8 w-full rounded-md border border-line-strong bg-panel px-2.5 outline-none placeholder:text-faint focus:border-faint"
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlight(0);
            if (scroller.current) scroller.current.scrollTop = 0;
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {!searching && sections.length > 0 && (
        <div className="flex justify-between px-2 pb-1">
          {sections.map((section) => (
            <Tooltip key={section.id} label={section.title}>
              <button
                type="button"
                aria-label={section.title}
                tabIndex={-1}
                className={`flex size-7 items-center justify-center rounded-md text-base transition-[filter,opacity] duration-100 hover:bg-accent/8 ${
                  current === section.id
                    ? "bg-accent/15"
                    : "opacity-60 grayscale hover:opacity-100 hover:grayscale-0"
                }`}
                // The focus stays in the field, for the keys.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => goTo(section.id)}
              >
                {GROUP_ICONS[section.id]}
              </button>
            </Tooltip>
          ))}
        </div>
      )}
      <div
        ref={scroller}
        className="relative h-72 overflow-y-auto border-t border-line px-2 pb-2 [scrollbar-width:thin]"
        onScroll={onScroll}
        onMouseOver={(event) => {
          const at = indexOf(event.target);
          if (at !== null) setHighlight(at);
        }}
        // The focus stays in the field, for the keys.
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          const at = indexOf(event.target);
          const emoji = at === null ? undefined : flat[at];
          if (emoji !== undefined) onPick(emoji.unicode, event.shiftKey);
        }}
      >
        {emojis === null ? (
          <p className="py-6 text-center text-faint">
            {t(failed ? "emoji.failed" : "emoji.loading")}
          </p>
        ) : flat.length === 0 ? (
          <p className="py-6 text-center text-faint">{t("emoji.none")}</p>
        ) : (
          <EmojiGrid sections={sections} searching={searching} />
        )}
      </div>
      <div className="flex h-10 items-center gap-2 border-t border-line px-3">
        {shown !== undefined && (
          <>
            <span className="text-xl leading-none">{shown.unicode}</span>
            <span className="truncate text-small text-muted">
              {shown.label}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * The emoji of every section, drawn again only when they change: the
 * panel above handles their clicks and the highlight.
 */
const EmojiGrid = memo(function EmojiGrid({
  sections,
  searching,
}: {
  sections: readonly Section[];
  searching: boolean;
}) {
  let index = 0;
  return sections.map((section) => (
    <section key={section.id} data-section={section.id}>
      {section.title !== "" && (
        <h3 className="sticky top-0 z-10 bg-bg pt-2 pb-1 text-small font-medium text-muted">
          {section.title}
        </h3>
      )}
      <div
        className={`grid gap-0.5 ${searching ? "pt-2" : ""}`}
        style={{ gridTemplateColumns: `repeat(${COLUMNS}, 1fr)` }}
      >
        {section.emojis.map((emoji) => (
          <button
            key={`${section.id}-${emoji.unicode}`}
            type="button"
            data-index={index++}
            aria-label={emoji.label}
            tabIndex={-1}
            className="flex aspect-square items-center justify-center rounded-md text-xl leading-none hover:bg-accent/8 data-highlighted:bg-accent/15"
          >
            {emoji.unicode}
          </button>
        ))}
      </div>
    </section>
  ));
});
