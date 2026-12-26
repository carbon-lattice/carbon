import { Facet } from "@codemirror/state";

/** Whether the note is drawn to be printed: nothing plays or scrolls. */
export const onPaper = Facet.define<boolean, boolean>({
  combine: (values) => values.some(Boolean),
});
