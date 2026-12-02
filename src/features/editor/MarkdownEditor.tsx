import type { SplitDirection } from "../workspace/workspace";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { indentUnit, syntaxHighlighting } from "@codemirror/language";
import {
  blockId,
  footnote,
  hashtag,
  noteComment,
  wikiLink,
} from "@carbon/core";
import {
  Compartment,
  EditorState,
  Transaction,
  type Extension,
} from "@codemirror/state";
import { drawSelection, EditorView, keymap } from "@codemirror/view";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  editorTheme,
  markdownHighlight,
  sourceHighlight,
} from "./editor-theme";
import { scrollParentOf } from "./glide";
import { headingNameHost, headingNameSync } from "./header/heading-name";
import { takeHandedView } from "./view-handover";
import { shortcutLetter } from "../workspace/shortcut-letter";
import { EditorContextMenu } from "./context-menu/EditorContextMenu";
import { heldSelection } from "./held-selection";
import { codeLinesSelected } from "./code/code-lines-selected";
import { markdownInput } from "./markdown-input";
import {
  noteProperties,
  noteTextStats,
  textStats,
  type NoteStats,
} from "./stats/note-stats";
import { findReplace, openReplace } from "./find-replace";
import { layoutIndependentKeys } from "./layout-keys";
import { isMac, keys, useCommands } from "../commands/commands";
import { openSearchPanel } from "@codemirror/search";
import { livePreview } from "./live-preview/live-preview";
import { commentPreview } from "./live-preview/live-preview-comment";
import { listGuides } from "./live-preview/list-guides";
import { lineNumbers } from "./line-numbers";
import { useWideTables, wideTables, wideTablesOf } from "./table/wide-tables";
import { listHangingIndent } from "./live-preview/list-hanging-indent";
import { listContinueKeymap } from "./formatting/list-continue";
import { listPaste } from "./formatting/list-paste";
import {
  inlineTitlePreference,
  formatOnSavePreference,
  lineNumbersPreference,
  listGuidesPreference,
  propertiesPreference,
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
  useOpenWebLink,
  webLinkOpener,
  webLinkStyle,
} from "./links/web-link";
import { linkPreview } from "./links/link-preview";
import { footnoteHover } from "./live-preview/footnote-hover";
import { formatPlaceholder, toggleComment } from "./formatting/formatting";
import { formatNoteText } from "./formatting/format-note";
import { t as translate, useT } from "../i18n/i18n";
import { missingLinks } from "./links/missing-links";
import { tablePreview } from "./table/live-preview-table";
import { sourceTables } from "./table/source-table";
import { embedPreview } from "./live-preview/live-preview-embed";
import {
  addProperty,
  frontmatterPreview,
  frontmatterSource,
  propertiesShown,
} from "./live-preview/live-preview-frontmatter";
import {
  outlineHost,
  outlineOf,
  outlineTracker,
  revealHeading,
  type OutlineLink,
} from "./outline";

interface MarkdownEditorProps {
  /**
   * The text to show. The editor owns the text while the user types; it
   * takes `text` again only when `revision` changes, which is how a note
   * that changed on disk is shown. To edit another note, mount a new
   * editor (give it another `key`).
   */
  text: string;
  revision: number;
  /** What is being edited, for screen readers. */
  label: string;
  /** The path of the note, to remember which of its tables are wide. */
  notePath?: string;
  /** Called with the whole text after every edit the user makes. */
  onChange?: (text: string) => void;
  /**
   * Connects the editor to the other editors of the note, in other panes:
   * the whole text after each edit made in one of them is shown here as
   * it is, not as an edit of this editor, to save or to undo. Returns how
   * to disconnect.
   */
  peers?: (apply: (text: string) => void) => () => void;
  /** Called when the user asks to save: Ctrl+S, or Cmd+S on a Mac. */
  onSave?: () => void;
  /** Shows the images of the note and saves pasted and dropped ones. */
  images?: ImageHost;
  /** Shows the raw Markdown: no live preview, every mark visible. */
  sourceMode?: boolean;
  /** Shows the note to read: no cursor, no typing; tasks can be ticked. */
  readOnly?: boolean;
  /**
   * Receives the headings of the note and lets them be gone to. Given
   * later, or given again, it is told the headings at once: an editor in
   * a pane that becomes active takes the outline over.
   */
  outline?: OutlineLink;
  /** Suggests notes to link to after "[[", and follows links. */
  links?: LinkHost;
  /** Suggests tags while one is typed; without it, none are. */
  tags?: TagHost;
  /**
   * Told how long the note is and what is selected: at once, then as the
   * selection changes, and a moment after the text changes.
   */
  onStats?: (stats: NoteStats) => void;
  /**
   * A place to go to: the cursor moves to offset `at` and the editor
   * scrolls it into view. A new `id` goes there again.
   */
  reveal?: { at: number; id: number } | null;
  /**
   * The editor the user works in: it offers its commands, such as "Find
   * in note", in the command palette.
   */
  active?: boolean;
  /** Told of the CodeMirror view once it is made, and `null` as it goes. */
  onView?: (view: EditorView | null) => void;
  /** Closes the tab of the note: "Close tab" in the menu, when given. */
  onCloseTab?: () => void;
  /** Opens the note in a new pane: "Split right" and "Split down" in the menu. */
  onSplit?: (direction: SplitDirection) => void;
  /** Closes the pane of the note: "Close pane" in the menu, when given. */
  onClosePane?: () => void;
  /** Takes the note out to a tab of its own: in the menu, when given. */
  onMoveToNewTab?: () => void;
  /**
   * The name of the note, and how to rename it: the first heading offers
   * to take the name or give it in the menu, and the name follows the
   * heading if the settings say so (`headingNameSync`).
   */
  title?: NoteName;
}

/** The name of a note, for its first heading to follow or be followed. */
export interface NoteName {
  /** Its file name, without `.md`. */
  name: string;
  rename(name: string): void;
}

/** How long typing must stop before the whole note is counted again. */
const STATS_DELAY_MS = 200;

/** Everything live preview adds; source mode leaves it out. */
const livePreviewExtensions: Extension = [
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
];
/** Source mode: the Markdown as it is, its tables whole (`sourceTables`). */
const noPreview: Extension = [
  syntaxHighlighting(sourceHighlight),
  sourceTables,
  frontmatterSource,
];

/** A CodeMirror 6 editor for one Markdown text. */
export function MarkdownEditor({
  text,
  revision,
  label,
  notePath,
  onChange,
  peers,
  onSave,
  images,
  sourceMode = false,
  readOnly = false,
  outline,
  links,
  tags,
  reveal = null,
  active = false,
  onStats,
  onView,
  onCloseTab,
  onSplit,
  onClosePane,
  onMoveToNewTab,
  title,
}: MarkdownEditorProps) {
  const t = useT();
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  /** Holds the live preview, so it can be turned off and on in place. */
  const preview = useRef(new Compartment());
  /** Holds whether the note can be edited, switched in place too. */
  const editing = useRef(new Compartment());
  /** Holds the indent the settings choose. */
  const options = useRef(new Compartment());
  const indent = indentPreference.use();
  /** Holds the lines along nested lists, while the settings show them. */
  const guides = useRef(new Compartment());
  const showGuides = listGuidesPreference.use();
  /** Holds the line numbers, while the settings show them. */
  const numbers = useRef(new Compartment());
  const showNumbers = lineNumbersPreference.use();
  /** Holds whether the block of properties is shown. */
  const propertiesBlock = useRef(new Compartment());
  const showProperties = propertiesPreference.use();
  /** Holds which tables take the whole width of the note. */
  const wide = useRef(new Compartment());
  const wideOnes = useWideTables(notePath);
  /** How web links and email addresses open, from the app. */
  const openWebLink = useOpenWebLink();
  // The latest values, so new ones do not rebuild the editor.
  const latest = useRef({
    text,
    notePath,
    onChange,
    onSave,
    images,
    sourceMode,
    readOnly,
    outline,
    links,
    tags,
    onStats,
    openWebLink,
    title,
  });
  useEffect(() => {
    latest.current = {
      text,
      notePath,
      onChange,
      onSave,
      images,
      sourceMode,
      readOnly,
      outline,
      links,
      tags,
      onStats,
      openWebLink,
      title,
    };
  }, [
    text,
    notePath,
    onChange,
    onSave,
    images,
    sourceMode,
    readOnly,
    outline,
    links,
    tags,
    onStats,
    openWebLink,
    title,
  ]);

  // The latest `onView`, so a new one does not rebuild the editor.
  const latestView = useRef(onView);
  useEffect(() => {
    latestView.current = onView;
  }, [onView]);

  // Before the first paint, so a note never shows as an empty area first.
  useLayoutEffect(() => {
    if (host.current === null) return;
    // The whole text is counted a moment after typing stops, not on every
    // key: a long note would slow typing down. A selection is counted at
    // once, it is short.
    let counted = noteTextStats(latest.current.text);
    let properties = noteProperties(latest.current.text);
    let counting: ReturnType<typeof setTimeout> | undefined;
    const report = (state: EditorState) => {
      const { from, to, empty } = state.selection.main;
      latest.current.onStats?.({
        text: counted,
        properties,
        selection: empty ? null : textStats(state.sliceDoc(from, to)),
      });
    };
    const extensions: Extension = [
      history(),
      // The cursor is drawn by the editor: the caret of WebKitGTK lagged
      // behind a change next to a widget, such as Tab in a list, and the
      // old one stayed on screen for a while. The selection stays the
      // one of the page (`editorTheme`).
      drawSelection(),
      EditorView.lineWrapping,
      // GitHub Flavored Markdown: tables, task lists, strikethrough.
      // The language of a code block is loaded when one first uses it,
      // found by its name or by the file the fence names.
      // Wiki links, tags, block ids, comments and footnotes come from the core: one grammar for the
      // editor and the index (ADR-012).
      markdown({
        base: markdownLanguage,
        codeLanguages: codeLanguage,
        extensions: [wikiLink, hashtag, blockId, noteComment, footnote],
        // Its Enter adds a blank line in a loose list: ours does not.
        addKeymap: false,
      }),
      listContinueKeymap,
      // "- Text" pasted after "- " makes no second marker.
      listPaste,
      syntaxHighlighting(markdownHighlight),
      preview.current.of(
        latest.current.sourceMode ? noPreview : livePreviewExtensions,
      ),
      editing.current.of(editable(!latest.current.readOnly)),
      options.current.of(editorOptions(indentPreference.get())),
      guides.current.of(listGuidesPreference.get() ? listGuides : []),
      numbers.current.of(lineNumbersPreference.get() ? lineNumbers : []),
      propertiesBlock.current.of(
        propertiesShown.of(propertiesPreference.get()),
      ),
      wide.current.of(wideTables.of(wideTablesOf(latest.current.notePath))),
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
      // Tab indents, as a notes editor should. It never moves the focus
      // out: the app turns that off (useTabFocusGuard).
      keymap.of([
        {
          key: "Mod-s",
          preventDefault: true,
          // Tidied up first, if the setting says so: the save then
          // writes the note as it is formatted.
          run: (view) => {
            if (formatOnSavePreference.get()) formatNoteText(view);
            latest.current.onSave?.();
            return true;
          },
        },
        // Comments as Carbon writes them, "%%…%%", not the HTML
        // comments of the default keymap.
        {
          key: "Mod-/",
          run: (view) => {
            const spec = toggleComment(view.state);
            if (spec === null) return false;
            view.dispatch(spec);
            return true;
          },
        },
        ...defaultKeymap,
        ...historyKeymap,
        indentWithTab,
      ]),
      EditorView.contentAttributes.of({ "aria-label": label }),
      EditorView.updateListener.of((update) => {
        // Text that came from disk is not an edit to save.
        const fromDisk = update.transactions.some((transaction) =>
          transaction.annotation(Transaction.remote),
        );
        if (update.docChanged && !fromDisk) {
          latest.current.onChange?.(update.state.doc.toString());
        }
        if (update.docChanged) {
          clearTimeout(counting);
          counting = setTimeout(() => {
            const text = view.state.doc.toString();
            counted = noteTextStats(text);
            properties = noteProperties(text);
            report(view.state);
          }, STATS_DELAY_MS);
        }
        if (update.selectionSet) report(update.state);
      }),
    ];
    // A note just renamed starts where its editor was (`handOverView`).
    const handed = takeHandedView(
      latest.current.notePath,
      latest.current.text,
      extensions,
    );
    const view = new EditorView({
      parent: host.current,
      state:
        handed?.state ??
        EditorState.create({ doc: latest.current.text, extensions }),
    });
    if (handed !== null) {
      if (handed.view.focused) view.focus();
      const scroller = scrollParentOf(view.dom);
      const scrollTop = handed.view.scrollTop;
      if (scroller !== null) {
        scroller.scrollTop = scrollTop;
        // Again once the editor has measured its lines.
        requestAnimationFrame(() => {
          scroller.scrollTop = scrollTop;
        });
      }
    }
    editor.current = view;
    report(view.state);
    latestView.current?.(view);
    return () => {
      clearTimeout(counting);
      editor.current = null;
      latestView.current?.(null);
      view.destroy();
    };
  }, [label]);

  useCommands(
    useMemo(() => {
      if (!active) return [];
      return [
        {
          id: "editor.find",
          title: t("find.label"),
          shortcut: keys("Mod+F"),
          run: () => {
            if (editor.current !== null) openSearchPanel(editor.current);
          },
        },
        {
          id: "editor.addProperty",
          title: t("editor.addProperty"),
          run: () => {
            const view = editor.current;
            // The block that takes it is drawn only in live preview.
            if (view === null || latest.current.sourceMode) return;
            if (latest.current.readOnly) return;
            // The block opens for it, if it was hidden.
            propertiesPreference.set(true);
            addProperty(view);
          },
        },
        {
          id: "editor.replace",
          title: t("editor.replaceInNote"),
          shortcut: keys("Mod+H"),
          run: () => {
            if (editor.current !== null) openReplace(editor.current);
          },
        },
      ];
    }, [t, active]),
  );

  // After the editor is made: the outline it is given hears of the note.
  useEffect(() => {
    const view = editor.current;
    if (view === null || outline === undefined) return;
    const { headings, current } = outlineOf(view.state);
    outline.headings(headings);
    outline.current(current);
    return outline.connect((index) =>
      // Whether the name of the note is shown above the text now.
      revealHeading(view, index, inlineTitlePreference.get()),
    );
  }, [outline, label]);

  useEffect(() => {
    const view = editor.current;
    if (view === null) return;
    const extensions = sourceMode ? noPreview : livePreviewExtensions;
    if (preview.current.get(view.state) === extensions) return;
    // Lines change height when the marks show or hide: the line at the
    // top of the view stays where it is.
    keepingPlace(view, () =>
      view.dispatch({ effects: preview.current.reconfigure(extensions) }),
    );
  }, [sourceMode]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: options.current.reconfigure(editorOptions(indent)),
    });
  }, [indent]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: guides.current.reconfigure(showGuides ? listGuides : []),
    });
  }, [showGuides]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: numbers.current.reconfigure(showNumbers ? lineNumbers : []),
    });
  }, [showNumbers]);

  useEffect(() => {
    const view = editor.current;
    if (view === null) return;
    // The block comes or goes above the text: the line at the top of the
    // view stays where it is.
    keepingPlace(view, () =>
      view.dispatch({
        effects: propertiesBlock.current.reconfigure(
          propertiesShown.of(showProperties),
        ),
      }),
    );
  }, [showProperties]);

  useEffect(() => {
    editor.current?.dispatch({
      effects: wide.current.reconfigure(wideTables.of(wideOnes)),
    });
  }, [wideOnes]);

  useEffect(() => {
    const view = editor.current;
    if (view === null) return;
    view.dispatch({
      effects: editing.current.reconfigure(editable(!readOnly)),
    });
    // Out of the editor: the cursor and the Markdown under it go away.
    if (readOnly && view.hasFocus) view.contentDOM.blur();
  }, [readOnly]);

  // The note around the editor holds the focus, as when it was just
  // opened or is read: the keymap of the editor does not see the keys
  // there, so find and replace are opened from here.
  useEffect(() => {
    if (!active) return;
    function onKeyDown(event: KeyboardEvent) {
      const view = editor.current;
      if (view === null || event.defaultPrevented) return;
      // Ctrl, or Cmd on a Mac, alone: as the keymap of the editor.
      const mod = isMac ? event.metaKey : event.ctrlKey;
      if (!mod || event.altKey || event.shiftKey) return;
      // Only around the editor: in the text, its keymap does it.
      const target = event.target;
      if (!(target instanceof Node) || !target.contains(view.dom)) return;
      const letter = shortcutLetter(event);
      if (letter === "f") openSearchPanel(view);
      else if (letter === "h" && !latest.current.readOnly) openReplace(view);
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active]);

  // Ctrl+/ comments out, by the place of the key, as the shortcuts of the
  // app: on a Russian layout it types ".", and WebKitGTK hands such a
  // press over to the emoji chooser of GTK and CodeMirror never gets it.
  // Taken on the way down, before anything else sees it.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const view = editor.current;
      if (view === null || !view.hasFocus || event.code !== "Slash") return;
      const mod = isMac ? event.metaKey : event.ctrlKey;
      if (!mod || event.altKey || event.shiftKey) return;
      const spec = toggleComment(view.state);
      if (spec !== null) view.dispatch(spec);
      event.preventDefault();
      event.stopPropagation();
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  // After the editor is made, so a note opened at a place goes there.
  useEffect(() => {
    const view = editor.current;
    if (view === null || reveal === null) return;
    // The offset may come from an older version of the text.
    const at = Math.min(reveal.at, view.state.doc.length);
    // Focused first, as for a heading of the outline (`revealHeading`):
    // the cursor is placed by the text with the Markdown under it shown.
    view.focus();
    view.dispatch({
      selection: { anchor: at },
      effects: EditorView.scrollIntoView(at, { y: "center" }),
    });
  }, [reveal]);

  // A new revision: show `text` in place of what the editor holds.
  useEffect(() => {
    const view = editor.current;
    if (view !== null) showText(view, text);
  }, [text, revision]);

  // An edit in another editor of the note: shown here as it is.
  useEffect(() => {
    if (peers === undefined) return;
    return peers((next) => {
      const view = editor.current;
      if (view !== null) showText(view, next);
    });
  }, [peers]);

  // Fills the space below the note name, and grows with a longer text.
  return (
    <EditorContextMenu
      view={() => editor.current}
      readOnly={readOnly}
      notePath={notePath}
      onCloseTab={onCloseTab}
      onSplit={onSplit}
      onClosePane={onClosePane}
      onMoveToNewTab={onMoveToNewTab}
      title={title}
    >
      <div ref={host} className="flex flex-1 flex-col" />
    </EditorContextMenu>
  );
}

/**
 * Shows `text` in place of what `view` holds, changing only the part that
 * differs. It is not an edit of this editor: not saved, and not undone,
 * since undo must not bring back a version that is no longer on disk or
 * that another editor of the note replaced.
 */
function showText(view: EditorView, text: string): void {
  const change = difference(view.state.doc.toString(), text);
  if (change === null) return;
  view.dispatch({
    changes: change,
    annotations: [
      Transaction.remote.of(true),
      Transaction.addToHistory.of(false),
    ],
  });
}

/**
 * The one replacement that turns `from` into `to`, or `null` if they are
 * equal. Only the part that differs is replaced, so the cursor and the
 * scroll position stay where they are when the change is elsewhere.
 */
function difference(
  from: string,
  to: string,
): { from: number; to: number; insert: string } | null {
  if (from === to) return null;
  const shortest = Math.min(from.length, to.length);
  let start = 0;
  while (start < shortest && from[start] === to[start]) start++;
  let end = 0;
  while (
    end < shortest - start &&
    from[from.length - 1 - end] === to[to.length - 1 - end]
  ) {
    end++;
  }
  return {
    from: start,
    to: from.length - end,
    insert: to.slice(start, to.length - end),
  };
}

/**
 * Whether the user can change the note. Not editable, the text takes no
 * focus, so live preview never shows the Markdown under a cursor.
 */
/** What Tab puts in for one level (`indentWithTab` follows it). */
function editorOptions(indent: Indent) {
  const text = indentText(indent);
  return [
    indentUnit.of(text),
    // A tab is as wide as a level of spaces would be.
    EditorState.tabSize.of(indent === "tab" ? 4 : text.length),
  ];
}

function editable(on: boolean) {
  return [EditorView.editable.of(on), EditorState.readOnly.of(!on)];
}

/**
 * Runs `change`, then scrolls so that the line at the top of the view is
 * where it was before, for a change that makes lines taller or shorter.
 * At once, not gliding, whatever the scroll is set to.
 */
function keepingPlace(view: EditorView, change: () => void): void {
  const scroller = scrollParentOf(view.dom);
  if (scroller === null) {
    change();
    return;
  }
  const viewTop = scroller.getBoundingClientRect().top;
  // The line at the top of the view, and how far its top is from there.
  const at = view.lineBlockAtHeight(viewTop - view.documentTop).from;
  const offsetOf = () => view.documentTop + view.lineBlockAt(at).top - viewTop;
  const before = offsetOf();
  change();
  view.requestMeasure({
    read: offsetOf,
    write(after) {
      if (Math.abs(after - before) < 1) return;
      scroller.scrollTo({
        top: scroller.scrollTop + after - before,
        behavior: "instant",
      });
    },
  });
}
