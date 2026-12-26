import type { ReactNode } from "react";
import { Tooltip } from "../../ui/Tooltip";

/** The bar above a file shown in a tab where a note would be: its path. */
export function FileBar({
  path,
  history,
  children,
}: {
  path: string;
  /** Back and forward, at the start of the bar. */
  history?: ReactNode;
  /** What is done with the file, at the end. */
  children?: ReactNode;
}) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 border-b border-line px-1.5">
      {history}
      <Tooltip label={path}>
        <span className="min-w-0 flex-1 truncate px-2 text-muted">{path}</span>
      </Tooltip>
      {children}
    </header>
  );
}
