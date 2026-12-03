import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import type { IconComponent } from "./icons";

/**
 * The look of a button in the top row of the window, beside the window
 * buttons: the whole height of the row takes the click, only a rounded
 * square around the icon lights up. Lit while `pressed`. `unavailable`
 * greys it out for something planned and not made yet, without
 * `disabled`, so its tooltip still shows. It takes the props of a
 * `<button>`, so a tooltip or a menu can render it; `children` are drawn
 * over the icon, as the dot of the notifications.
 */
export function TopRowButton({
  label,
  icon: ButtonIcon,
  pressed = false,
  unavailable = false,
  children,
  ...props
}: {
  label: string;
  icon: IconComponent;
  pressed?: boolean;
  unavailable?: boolean;
  children?: ReactNode;
} & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={unavailable || undefined}
      {...props}
      className={cx(
        "group flex h-full w-10 shrink-0 items-center justify-center outline-none",
        unavailable
          ? "cursor-default text-muted opacity-40 focus-visible:opacity-60"
          : pressed
            ? "text-fg"
            : "text-muted hover:text-fg",
      )}
    >
      <span
        className={cx(
          "relative flex size-8 items-center justify-center rounded-md",
          !unavailable &&
            "transition-colors duration-100 group-hover:bg-selected group-focus-visible:ring-1 group-focus-visible:ring-line-strong",
          pressed && "bg-selected",
        )}
      >
        <ButtonIcon className="size-5" />
        {children}
      </span>
    </button>
  );
}
