import { useId, type ReactNode, type RefObject } from "react";
import { dialogButton } from "../button-styles";
import { AppDialog } from "./AppDialog";

/**
 * A small dialog in the middle of the window that asks before doing
 * something: a title, a line of text and the answers, as
 * `QuestionButton`s. What takes the focus is the safe answer
 * (`initialFocus`), so a stray Enter does nothing for good. Escape or a
 * click outside answers as `onClose` says.
 */
export function QuestionDialog({
  open = true,
  title,
  text,
  onClose,
  initialFocus,
  alert = false,
  backdrop,
  children,
}: {
  open?: boolean;
  title: ReactNode;
  text: ReactNode;
  onClose: () => void;
  initialFocus?: RefObject<HTMLElement | null>;
  /** Asks about something that cannot be undone: an `alertdialog`. */
  alert?: boolean;
  /** The classes of the backdrop, if not the blurred one. */
  backdrop?: string;
  /** The answers. */
  children: ReactNode;
}) {
  const id = useId();
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      initialFocus={initialFocus}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      popupProps={alert ? { role: "alertdialog" } : undefined}
      backdrop={backdrop}
      className="dialog-center h-fit max-h-(--cb-dialog-max-h) w-full max-w-[min(440px,var(--cb-dialog-max-w))] overflow-auto rounded-lg border border-line bg-bg p-4 shadow-dialog"
    >
      <h2 id={`${id}-title`} className="font-medium">
        {title}
      </h2>
      <p id={`${id}-text`} className="mt-1.5 text-muted">
        {text}
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">{children}</div>
    </AppDialog>
  );
}

/** An answer of a `QuestionDialog`, in one of the looks of `dialogButton`. */
export function QuestionButton({
  kind = "plain",
  ref,
  onClick,
  children,
}: {
  kind?: keyof typeof dialogButton;
  ref?: RefObject<HTMLButtonElement | null>;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      ref={ref}
      type="button"
      className={dialogButton[kind]}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
