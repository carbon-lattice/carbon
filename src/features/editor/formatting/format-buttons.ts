import { type MessageKey } from "../../i18n/i18n";
import { type FormatBarSize } from "./format-bar-size";
import {
  clearFormatting,
  toggleBold,
  toggleHighlight,
  toggleInlineCode,
  toggleItalic,
  toggleStrikethrough,
  toggleSubscript,
  toggleSuperscript,
} from "./inline-marks";
import { insertFootnote, insertLink } from "./insert-links";
import {
  toggleBulletList,
  toggleCodeBlock,
  toggleOrderedList,
  toggleQuote,
  toggleTaskList,
} from "./block-format";
import { type FormatCommand } from "./formatting";
import {
  BoldIcon,
  BulletListIcon,
  ClearFormattingIcon,
  CodeBlockIcon,
  FootnoteIcon,
  HeadingIcon,
  HighlightIcon,
  InlineCodeIcon,
  InsertLinkIcon,
  ItalicIcon,
  OrderedListIcon,
  QuoteIcon,
  StrikethroughIcon,
  SubscriptIcon,
  SuperscriptIcon,
  TaskListIcon,
  type IconComponent,
} from "../../../ui/icons";

export interface FormatButton {
  label: MessageKey;
  /** What a press does; `null` for the heading, which opens its menu. */
  command: FormatCommand | null;
  icon: IconComponent;
}

/** The buttons, in groups: inline marks, blocks, and clearing them. */
export const GROUPS: FormatButton[][] = [
  [
    {
      label: "format.bold",
      command: toggleBold,
      icon: BoldIcon,
    },
    {
      label: "format.italic",
      command: toggleItalic,
      icon: ItalicIcon,
    },
    {
      label: "format.strikethrough",
      command: toggleStrikethrough,
      icon: StrikethroughIcon,
    },
    {
      label: "format.highlight",
      command: toggleHighlight,
      icon: HighlightIcon,
    },
    {
      label: "format.code",
      command: toggleInlineCode,
      icon: InlineCodeIcon,
    },
    {
      label: "format.subscript",
      command: toggleSubscript,
      icon: SubscriptIcon,
    },
    {
      label: "format.superscript",
      command: toggleSuperscript,
      icon: SuperscriptIcon,
    },
    {
      label: "format.link",
      command: insertLink,
      icon: InsertLinkIcon,
    },
    {
      label: "format.footnote",
      command: insertFootnote,
      icon: FootnoteIcon,
    },
  ],
  [
    {
      label: "format.heading",
      command: null,
      icon: HeadingIcon,
    },
    {
      label: "format.bulletList",
      command: toggleBulletList,
      icon: BulletListIcon,
    },
    {
      label: "format.orderedList",
      command: toggleOrderedList,
      icon: OrderedListIcon,
    },
    {
      label: "format.taskList",
      command: toggleTaskList,
      icon: TaskListIcon,
    },
    {
      label: "format.quote",
      command: toggleQuote,
      icon: QuoteIcon,
    },
    {
      label: "format.codeBlock",
      command: toggleCodeBlock,
      icon: CodeBlockIcon,
    },
  ],
  [
    {
      label: "format.clear",
      command: clearFormatting,
      icon: ClearFormattingIcon,
    },
  ],
];

/** The buttons, their icons and the lines between groups at each size. */
export const SIZES: Record<
  FormatBarSize,
  { button: string; icon: string; separator: string }
> = {
  small: { button: "size-8", icon: "size-5", separator: "h-5" },
  medium: { button: "size-10", icon: "size-6", separator: "h-6" },
  large: { button: "size-12", icon: "size-7", separator: "h-7" },
};

export const SIZE_LABELS: Record<FormatBarSize, MessageKey> = {
  small: "format.size.small",
  medium: "format.size.medium",
  large: "format.size.large",
};
