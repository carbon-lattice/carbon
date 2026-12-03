import type { ComponentProps, ReactNode } from "react";

/** The props every icon takes: those of an `<svg>`, its ref among them. */
export type IconProps = Omit<ComponentProps<"svg">, "children">;

/**
 * The frame of every icon of the app: drawn with lines on 16 by 16, in
 * the colour of the text, 1.25 wide with round ends, hidden from screen
 * readers (the button or the item around it has the label). Each prop
 * can be changed, its size by `className` ("size-4" when none is given).
 */
export function Icon({
  className = "size-4",
  children,
  ...props
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}
