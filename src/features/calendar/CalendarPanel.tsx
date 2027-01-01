import type { Vault } from "@carbon/core";
import { useMemo, useState } from "react";
import { textButton } from "../../ui/button-styles";
import { cx } from "../../ui/cx";
import { IconButton } from "../../ui/IconButton";
import { ChevronLeftIcon, ChevronRightIcon } from "../../ui/icons";
import { askForDay } from "../daily-notes/open-day";
import { useLanguage, useT } from "../i18n/i18n";
import {
  addMonths,
  atTimeOf,
  firstWeekdayOf,
  monthDays,
  weekNumber,
} from "./month-days";
import { dayKey, useDayNotes } from "./use-day-notes";

/**
 * A month of days: a dot marks those with a daily note. A click on a day
 * opens its note, made if it is not there yet, and calls `onPicked`. Each
 * week has its number in the year at its left.
 */
export function CalendarPanel({
  vault,
  onPicked,
}: {
  vault: Vault;
  onPicked: () => void;
}) {
  const t = useT();
  const language = useLanguage();
  // As the panel opened: it is not open for long.
  const [today] = useState(() => new Date());
  const [month, setMonth] = useState(today);
  // English is spoken where weeks start on Sunday and where on Monday:
  // the system says where this is.
  const firstWeekday = firstWeekdayOf(
    language === "en" ? navigator.language : language,
  );
  const days = useMemo(
    () => monthDays(month, firstWeekday),
    [month, firstWeekday],
  );
  const written = useDayNotes(vault, days);
  const names = useMemo(
    () => ({
      month: new Intl.DateTimeFormat(language, { month: "long" }),
      weekday: new Intl.DateTimeFormat(language, { weekday: "short" }),
    }),
    [language],
  );

  return (
    // The padding is of each part, so the lines between them run from edge
    // to edge.
    <div>
      <div className="flex items-center gap-0.5 border-b border-line p-2">
        {/* The month and the year apart: together Russian adds "г.". */}
        <span className="min-w-0 flex-1 truncate pl-2 font-medium first-letter:uppercase">
          {names.month.format(month)} {month.getFullYear()}
        </span>
        <button
          type="button"
          className={textButton}
          onClick={() => setMonth(today)}
        >
          {t("calendar.today")}
        </button>
        <IconButton
          label={t("calendar.previousMonth")}
          icon={ChevronLeftIcon}
          onClick={() => setMonth(addMonths(month, -1))}
        />
        <IconButton
          label={t("calendar.nextMonth")}
          icon={ChevronRightIcon}
          onClick={() => setMonth(addMonths(month, 1))}
        />
      </div>
      {/* The heads of the columns: of the numbers of the weeks, and the
          names of the days. */}
      <div className="flex gap-1.5 border-b border-line px-2">
        <span className="flex w-7 shrink-0 items-center justify-center border-r border-line pr-1.5 text-label text-faint">
          {t("calendar.week")}
        </span>
        <div className="grid min-w-0 flex-1 grid-cols-7 gap-0.5 py-1">
          {days.slice(0, 7).map((day) => (
            <span
              key={day.getDay()}
              className="py-1 text-center text-label text-faint"
            >
              {names.weekday.format(day)}
            </span>
          ))}
        </div>
      </div>
      <div className="flex gap-1.5 px-2">
        {/* The numbers of the weeks in the year, each beside its row. */}
        <div className="grid w-7 shrink-0 gap-0.5 border-r border-line pt-1.5 pr-1.5 pb-2 text-label text-faint tabular-nums">
          {days
            .filter((_, index) => index % 7 === 0)
            .map((start) => (
              <span
                key={dayKey(start)}
                className="flex h-8 items-center justify-center"
              >
                {weekNumber(start)}
              </span>
            ))}
        </div>
        <div className="grid min-w-0 flex-1 grid-cols-7 gap-0.5 pt-1.5 pb-2">
          {days.map((day) => {
            const key = dayKey(day);
            const isToday = key === dayKey(today);
            return (
              <button
                key={key}
                type="button"
                className={cx(
                  "relative flex h-8 items-center justify-center rounded-md outline-none focus-visible:ring-1 focus-visible:ring-line-strong",
                  isToday
                    ? "bg-solid font-medium text-on-solid"
                    : "hover:bg-selected",
                  !isToday &&
                    day.getMonth() !== month.getMonth() &&
                    "text-faint",
                )}
                onClick={() => {
                  // With the time of now, which a template may write.
                  askForDay(atTimeOf(day, new Date()));
                  onPicked();
                }}
              >
                {day.getDate()}
                {written.has(key) && (
                  <span
                    className={cx(
                      "absolute bottom-1 size-1 rounded-full",
                      isToday ? "bg-on-solid" : "bg-link",
                    )}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
