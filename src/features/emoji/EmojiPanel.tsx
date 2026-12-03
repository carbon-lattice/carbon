import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useLanguage, useT, type MessageKey } from "../i18n/i18n";
import { Tooltip } from "../../ui/Tooltip";
import { loadEmojis, recentEmojisPreference } from "./emoji-data";
import {
  EMOJI_GROUPS,
  searchEmojis,
  type Emoji,
  type EmojiGroup,
} from "./emoji-search";
import { EmojiGrid } from "./EmojiGrid";
import { COLUMNS, type Section } from "./emoji-section";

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

export function EmojiPanel({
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
