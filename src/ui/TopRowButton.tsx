import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import type { IconComponent } from "./icons";

/**
 * The look of a button in the top row of the window, beside the window
 * buttons: the whole height of the row takes the click, only a rounded
 * square around the icon lights up. Lit while `pressed`. It takes the props of a
 * `<button>`, so a tooltip or a menu can render it; `children` are drawn
 * over the icon, as the dot of the notifications.
 */
export function TopRowButton({
  label,
  icon: ButtonIcon,
  pressed = false,
  children,
  ...props
}: {
  label: string;
  icon: IconComponent;
  pressed?: boolean;
  children?: ReactNode;
} & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className={cx(
        "group flex h-full w-10 shrink-0 items-center justify-center outline-none",
        pressed ? "text-fg" : "text-muted hover:text-fg",
      )}
    >
      <span
        className={cx(
          "relative flex size-8 items-center justify-center rounded-md transition-colors duration-100 group-hover:bg-selected group-focus-visible:ring-1 group-focus-visible:ring-line-strong",
          pressed && "bg-selected",
        )}
      >
        <ButtonIcon className="size-5" />
        {children}
      </span>
    </button>
  );
}
