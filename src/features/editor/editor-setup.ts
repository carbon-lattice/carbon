import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { indentUnit, syntaxHighlighting } from "@codemirror/language";
import { noteMarkdown } from "@carbon/core";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { drawSelection, EditorView, keymap, tooltips } from "@codemirror/view";
import { scrollParentOf } from "./glide";
import {
  editorTheme,
  markdownHighlight,
  sourceHighlight,
} from "./editor-theme";
import { headingNameHost, headingNameSync } from "./header/heading-name";
import { heldSelection } from "./held-selection";
import { codeLinesSelected } from "./code/code-lines-selected";
import { codeLineDrag } from "./code/code-line-drag";
import { multiCursor } from "./multi-cursor";
import { markdownInput } from "./markdown-input";
import { type NoteStats } from "./stats/note-stats";
import { isNoteChecked } from "../spelling/spelling-options";
import { spelling } from "./spelling/spelling";
import { folding } from "./folding/folding";
import { findReplace } from "./find-replace";
import { layoutIndependentKeys } from "./layout-keys";
import { livePreview } from "./live-preview/live-preview";
import { commentPreview } from "./live-preview/live-preview-comment";
import { listGuides } from "./live-preview/list-guides";
import { lineNumbers } from "./line-numbers";
import { wideTables, wideTablesOf } from "./table/wide-tables";
import { nowrapColumns, nowrapColumnsOf } from "./table/nowrap-columns";
import { listHangingIndent } from "./live-preview/list-hanging-indent";
import { listContinueKeymap } from "./formatting/list-continue";
import { listPaste } from "./formatting/list-paste";
import {
  lineNumbersPreference,
  listGuidesPreference,
} from "../settings/note-style";
import { codeLanguage } from "./code/code-languages";
import { imageHost, type ImageHost } from "./images/image-host";
import { imageInput } from "./images/image-input";
import { imagePreview } from "./images/live-preview-image";
import {
  linkCompletion,
  linkHost,
  type LinkHost,
} from "./links/link-completion";
import {
  indentPreference,
  indentText,
  syncNameWithHeadingPreference,
  type Indent,
} from "../settings/editor-options";
import { tagHost, type TagHost } from "./links/tag-completion";
import { followOnClick, followOnModClick } from "./links/link-follow";
import {
  openWebLinkOnClick,
  webLinkHover,
  webLinkOpener,
  webLinkStyle,
} from "./links/web-link";
import { linkPreview } from "./links/link-preview";
import { footnoteHover } from "./live-preview/footnote-hover";
import { formatPlaceholder } from "./formatting/formatting";
import { formatNoteText } from "./formatting/format-note";
import {
  formatOnSavePreference,
  formatterEnabledPreference,
} from "../formatter/formatter-options";
import { t as translate } from "../i18n/i18n";
import { missingLinks } from "./links/missing-links";
import { templateFields } from "./template-fields";
import { templatesEnabledPreference } from "../templates/template-options";
import { tablePreview } from "./table/live-preview-table";
import { sourceTables } from "./table/source-table";
import { embedPreview } from "./live-preview/live-preview-embed";
import { frontmatterPreview } from "./live-preview/live-preview-frontmatter";
import { frontmatterSource } from "./live-preview/frontmatter-source";
import { outlineHost, outlineTracker, type OutlineLink } from "./outline";
import type { NoteName } from "./MarkdownEditor";

/*
 * The CodeMirror setup of the editor of a note, apart from its React
 * component: the extensions in their order, live preview and source mode,
 * and the options switched in place.
 */
/** Everything live preview adds; source mode leaves it out. */
export const livePreviewExtensions: Extension = [
  livePreview,
  commentPreview,
  frontmatterPreview,
  tablePreview,
  // A table the cursor is in shows its Markdown, whole, as in source mode.
  sourceTables,
  imagePreview,
  embedPreview,
  followOnClick,
  webLinkStyle,
  // Source mode shows the address: no need to tell it on hover.
  webLinkHover,
];
/**
 * Tooltips of the note, as link previews, stay in the text area of its
 * pane: past the column of the note, but not over the side panels nor
 * the bars above and below the text. Without room above a link, one
 * goes below it.
 */
const noteTooltips = tooltips({
  tooltipSpace: (view) =>
    scrollParentOf(view.dom)?.getBoundingClientRect() ?? {
      top: 0,
      left: 0,
      right: window.innerWidth,
      bottom: window.innerHeight,
    },
});

/** Source mode: the Markdown as it is, its tables whole (`sourceTables`). */
export const noPreview: Extension = [
  syntaxHighlighting(sourceHighlight),
  sourceTables,
  frontmatterSource,
];

export function editorOptions(indent: Indent) {
  const text = indentText(indent);
  return [
    indentUnit.of(text),
    // A tab is as wide as a level of spaces would be.
    EditorState.tabSize.of(indent === "tab" ? 4 : text.length),
  ];
}

export function editable(on: boolean) {
  return [EditorView.editable.of(on), EditorState.readOnly.of(!on)];
}

/** The compartments of an editor: the parts switched in place. */
export interface EditorCompartments {
  /** The live preview, so it can be turned off and on in place. */
  preview: Compartment;
  /** Whether the note can be edited. */
  editing: Compartment;
  /** The indent the settings choose. */
  options: Compartment;
  /** The lines along nested lists, while the settings show them. */
  guides: Compartment;
  /** The line numbers, while the settings show them. */
  numbers: Compartment;
  /** Which tables take the whole width of the note. */
  wide: Compartment;
  /** Which columns of tables keep to one line. */
  nowrap: Compartment;
  /** The words spelled wrong, while the settings check them. */
  spelling: Compartment;
  /** The fields of templates shown apart, while their module is on. */
  templateFields: Compartment;
}

/**
 * What the editor reads from its note as it runs, the latest of it: kept
 * in a ref, so a new value does not rebuild the editor.
 */
export interface EditorLatest {
  text: string;
  label: string;
  notePath?: string;
  onChange?: (text: string) => void;
  onSave?: () => void;
  images?: ImageHost;
  sourceMode: boolean;
  readOnly: boolean;
  outline?: OutlineLink;
  links?: LinkHost;
  tags?: TagHost;
  onStats?: (stats: NoteStats) => void;
  openWebLink: ((url: string) => Promise<void>) | null;
  title?: NoteName;
}

/**
 * The extensions of the editor of a note, in their order (which is their
 * precedence): the language, live preview or source mode, the hosts that
 * reach the note through `latest`, the keymap. The listener of updates
 * is added after them by the editor.
 */
export function noteExtensions(
  latest: { readonly current: EditorLatest },
  compartments: EditorCompartments,
): Extension[] {
  return [
    history(),
    // The cursor is drawn by the editor: the caret of WebKitGTK lagged
    // behind a change next to a widget, such as Tab in a list, and the
    // old one stayed on screen for a while. The selection stays the
    // one of the page (`editorTheme`).
    drawSelection(),
    multiCursor,
    EditorView.lineWrapping,
    // GitHub Flavored Markdown: tables, task lists, strikethrough.
    // The language of a code block is loaded when one first uses it,
    // found by its name or by the file the fence names.
    // Wiki links, tags, formulas and the rest of what Carbon adds come
    // from the core: one grammar for the editor and the index (ADR-012).
    markdown({
      base: markdownLanguage,
      codeLanguages: codeLanguage,
      extensions: noteMarkdown,
      // Its Enter adds a blank line in a loose list: ours does not.
      addKeymap: false,
    }),
    listContinueKeymap,
    // "- Text" pasted after "- " makes no second marker.
    listPaste,
    syntaxHighlighting(markdownHighlight),
    compartments.preview.of(
      latest.current.sourceMode ? noPreview : livePreviewExtensions,
    ),
    compartments.editing.of(editable(!latest.current.readOnly)),
    compartments.options.of(editorOptions(indentPreference.get())),
    compartments.guides.of(listGuidesPreference.get() ? listGuides : []),
    compartments.numbers.of(lineNumbersPreference.get() ? lineNumbers : []),
    compartments.wide.of(wideTables.of(wideTablesOf(latest.current.notePath))),
    compartments.nowrap.of(
      nowrapColumns.of(nowrapColumnsOf(latest.current.notePath)),
    ),
    compartments.templateFields.of(
      templatesEnabledPreference.get() ? templateFields : [],
    ),
    compartments.spelling.of(
      isNoteChecked(latest.current.notePath) ? spelling : [],
    ),
    folding(() => latest.current.notePath),
    listHangingIndent,
    imageInput,
    imageHost.of({
      load: (target) =>
        latest.current.images?.load(target) ?? Promise.resolve(null),
      save: (file) =>
        latest.current.images?.save(file) ??
        Promise.reject(new Error("Images cannot be saved here")),
      importFile: (path) =>
        latest.current.images?.importFile(path) ??
        Promise.reject(new Error("Images cannot be saved here")),
      refuse: (reason) => latest.current.images?.refuse(reason),
      open: (image) => latest.current.images?.open(image),
      get sizes() {
        return latest.current.images?.sizes;
      },
    }),
    linkCompletion,
    // The word the formatting bar puts on an empty line to type over.
    formatPlaceholder.of(translate("format.placeholder")),
    markdownInput,
    followOnModClick,
    openWebLinkOnClick,
    webLinkOpener.of((url) =>
      latest.current.openWebLink === null
        ? Promise.reject(new Error("Links cannot be opened here"))
        : latest.current.openWebLink(url),
    ),
    linkPreview,
    noteTooltips,
    footnoteHover,
    missingLinks,
    linkHost.of({
      notes: () => latest.current.links?.notes() ?? Promise.resolve([]),
      aliases: () => latest.current.links?.aliases() ?? Promise.resolve([]),
      get current() {
        return latest.current.links?.current ?? "";
      },
      headings: (target) =>
        latest.current.links?.headings(target) ?? Promise.resolve([]),
      blocks: (target) =>
        latest.current.links?.blocks(target) ?? Promise.resolve([]),
      blockId: (target, from) =>
        latest.current.links?.blockId(target, from) ?? Promise.resolve(null),
      missing: (targets) =>
        latest.current.links?.missing(targets) ?? Promise.resolve(new Set()),
      onIndexChange: (listener) =>
        latest.current.links?.onIndexChange(listener) ?? (() => {}),
      preview: (link) =>
        latest.current.links?.preview(link) ??
        Promise.reject(new Error("No preview here")),
      file: (target) =>
        latest.current.links?.file(target) ?? Promise.resolve(null),
      follow: (link, options) => latest.current.links?.follow(link, options),
    }),
    tagHost.of({
      suggestions: (written) =>
        latest.current.tags?.suggestions(written) ?? Promise.resolve([]),
    }),
    outlineTracker,
    headingNameSync,
    headingNameHost.of({
      enabled: () =>
        latest.current.title !== undefined &&
        !latest.current.readOnly &&
        syncNameWithHeadingPreference.get(),
      sync: (name) => latest.current.title?.rename(name),
    }),
    outlineHost.of({
      headings: (list) => latest.current.outline?.headings(list),
      current: (index) => latest.current.outline?.current(index),
    }),
    findReplace,
    layoutIndependentKeys,
    editorTheme,
    heldSelection,
    codeLinesSelected,
    codeLineDrag,
    // Tab indents, as a notes editor should. It never moves the focus
    // out: the app turns that off (useTabFocusGuard).
    keymap.of([
      {
        key: "Mod-s",
        preventDefault: true,
        // Tidied up first, if the setting says so: the save then
        // writes the note as it is formatted.
        run: (view) => {
          if (
            formatterEnabledPreference.get() &&
            formatOnSavePreference.get()
          ) {
            formatNoteText(view);
          }
          latest.current.onSave?.();
          return true;
        },
      },
      ...defaultKeymap,
      ...historyKeymap,
      indentWithTab,
    ]),
    EditorView.contentAttributes.of(() => ({
      "aria-label": latest.current.label,
    })),
  ];
}
