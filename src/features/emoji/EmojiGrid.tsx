import { memo } from "react";
import { COLUMNS, type Section } from "./emoji-section";

/**
 * The emoji of every section, drawn again only when they change: the
 * panel above handles their clicks and the highlight.
 */
export const EmojiGrid = memo(function EmojiGrid({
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
