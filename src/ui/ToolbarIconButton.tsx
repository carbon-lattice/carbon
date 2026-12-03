import type { ComponentProps, ReactNode } from "react";
import type { IconComponent } from "./icons";

/**
 * The look of a button of the toolbar, the strip at the left edge of the
 * window: the shell draws its own buttons with it, and a feature that
 * stands there, as the notifications, does too. It takes the props of a
 * `<button>`, so a menu or a tooltip can render it.
 * `children` are drawn over the icon, as the dot of the notifications.
 */
export function ToolbarIconButton({
  label,
  pressed,
  lifted = false,
  icon: ButtonIcon,
  children,
  ...props
}: {
  label: string;
  /** Lit, as while what it shows is shown. */
  pressed?: boolean;
  /** Picked up, as while dragged: lit, a little larger. */
  lifted?: boolean;
  icon: IconComponent;
  children?: ReactNode;
} & ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      // The whole width of the strip takes the click; only a rounded square
      // around the icon lights up, as on the panel buttons.
      className={`group flex h-10 w-full shrink-0 items-center justify-center outline-none hover:text-fg ${
        pressed === true || lifted ? "text-fg" : "text-muted"
      }`}
    >
      <span
        className={`relative flex size-8 items-center justify-center rounded-md transition-[background-color,scale] duration-100 group-hover:bg-selected group-focus-visible:ring-1 group-focus-visible:ring-line-strong motion-reduce:transition-none ${
          pressed === true || lifted ? "bg-selected" : ""
        } ${lifted ? "scale-110" : ""}`}
      >
        <ButtonIcon className="size-5" />
        {children}
      </span>
    </button>
  );
}
