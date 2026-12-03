import { createSignal, useSignal } from "../../lib/signal";

// How many dialogs are open now: an update found at start waits for none.
const changes = createSignal();
let openCount = 0;

/** One more dialog is open (`1`), or one fewer (`-1`). */
export function changeDialogCount(by: number): void {
  openCount += by;
  changes.notify();
}

/** Whether any dialog stands over the window. */
export function useAnyDialogOpen(): boolean {
  return useSignal(changes, () => openCount > 0);
}
