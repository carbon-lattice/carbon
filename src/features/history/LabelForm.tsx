import { useState } from "react";
import { useT } from "../i18n/i18n";
import { textButton } from "../../ui/button-styles";

/**
 * A field for the name of a version, with its own buttons: Enter keeps
 * it, Escape leaves it. An empty name is kept as no name.
 */
export function LabelForm({
  initial = "",
  placeholder,
  onDone,
  onCancel,
}: {
  initial?: string;
  placeholder: string;
  onDone: (label: string) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [label, setLabel] = useState(initial);
  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        onDone(label.trim());
      }}
    >
      <input
        autoFocus
        value={label}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-7 min-w-0 flex-1 rounded-md border border-line-strong bg-panel px-2 outline-none focus-visible:ring-1 focus-visible:ring-line-strong"
        onChange={(event) => setLabel(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }}
      />
      <button type="submit" className={textButton}>
        {t("history.keepLabel")}
      </button>
    </form>
  );
}
