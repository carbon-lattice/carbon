import { Compartment } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { useEffect } from "react";
import { listGuides } from "./live-preview/list-guides";
import { lineNumbers } from "./line-numbers";
import { useWideTables, wideTables } from "./table/wide-tables";
import { nowrapColumns, useNowrapColumns } from "./table/nowrap-columns";
import {
  lineNumbersPreference,
  listGuidesPreference,
} from "../settings/note-style";
import { indentPreference } from "../settings/editor-options";
import { useState, type RefObject } from "react";
import {
  editable,
  editorOptions,
  livePreviewExtensions,
  noPreview,
  type EditorCompartments,
} from "./editor-setup";
import { keepingPlace } from "./editor-text";
import { useNoteChecked } from "../spelling/spelling-options";
import { showSpelling, spelling, SPELLING_OUT_MS } from "./spelling/spelling";
import { templateFields } from "./template-fields";
import { templatesEnabledPreference } from "../templates/template-options";

/**
 * The compartments of an editor and the settings they follow: each is
 * switched in place as its setting changes, the line at the top of the
 * view kept where it was when lines change height.
 */
export function useEditorCompartments(
  editor: RefObject<EditorView | null>,
  {
    sourceMode,
    readOnly,
    notePath,
  }: { sourceMode: boolean; readOnly: boolean; notePath?: string },
): EditorCompartments {
  const [compartments] = useState<EditorCompartments>(() => ({
    preview: new Compartment(),
    editing: new Compartment(),
    options: new Compartment(),
    guides: new Compartment(),
    numbers: new Compartment(),
    wide: new Compartment(),
    nowrap: new Compartment(),
    templateFields: new Compartment(),
    spelling: new Compartment(),
  }));
  const indent = indentPreference.use();
  const showGuides = listGuidesPreference.use();
  const showNumbers = lineNumbersPreference.use();
  const wideOnes = useWideTables(notePath);
  const nowrapOnes = useNowrapColumns(notePath);
  const showFields = templatesEnabledPreference.use();
  const checkSpelling = useNoteChecked(notePath);

  useEffect(() => {
    const view = editor.current;
    if (view === null) return;
    const extensions = sourceMode ? noPreview : livePreviewExtensions;
    if (compartments.preview.get(view.state) === extensions) return;
    // Lines change height when the marks show or hide: the line at the
    // top of the view stays where it is.
    keepingPlace(view, () =>
      view.dispatch({ effects: compartments.preview.reconfigure(extensions) }),
    );
  }, [sourceMode, compartments, editor]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: compartments.options.reconfigure(editorOptions(indent)),
    });
  }, [indent, compartments, editor]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: compartments.guides.reconfigure(showGuides ? listGuides : []),
    });
  }, [showGuides, compartments, editor]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: compartments.numbers.reconfigure(showNumbers ? lineNumbers : []),
    });
  }, [showNumbers, compartments, editor]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: compartments.wide.reconfigure(wideTables.of(wideOnes)),
    });
  }, [wideOnes, compartments, editor]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: compartments.nowrap.reconfigure(nowrapColumns.of(nowrapOnes)),
    });
  }, [nowrapOnes, compartments, editor]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: compartments.templateFields.reconfigure(
        showFields ? templateFields : [],
      ),
    });
  }, [showFields, compartments, editor]);

  useEffect(() => {
    const view = editor.current;
    if (view === null) return;
    if (checkSpelling) {
      view.dispatch({
        effects: [
          compartments.spelling.reconfigure(spelling),
          showSpelling.of(true),
        ],
      });
      return;
    }
    // The waves go out first.
    view.dispatch({ effects: showSpelling.of(false) });
    const timer = setTimeout(
      () => view.dispatch({ effects: compartments.spelling.reconfigure([]) }),
      SPELLING_OUT_MS,
    );
    return () => clearTimeout(timer);
  }, [checkSpelling, compartments, editor]);

  useEffect(() => {
    const view = editor.current;
    if (view === null) return;
    view.dispatch({
      effects: compartments.editing.reconfigure(editable(!readOnly)),
    });
    // Out of the editor: the cursor and the Markdown under it go away.
    if (readOnly && view.hasFocus) view.contentDOM.blur();
  }, [readOnly, compartments, editor]);

  return compartments;
}
