import { Menu } from "@base-ui/react/menu";
import { useT, type MessageKey } from "../../i18n/i18n";
import { log } from "../../log/log";
import { copyCodeWithoutCommentsPreference } from "../../settings/editor-options";
import {
  BulletListIcon,
  CodeIcon,
  CodeLineIcon,
  ColumnLeftIcon,
  ColumnNowrapIcon,
  ColumnRightIcon,
  CopyIcon,
  EmailIcon,
  ImageWrapIcon,
  InlineTitleIcon,
  LinkIcon,
  MoveDownIcon,
  MoveLeftIcon,
  MoveRightIcon,
  MoveUpIcon,
  OpenLinkIcon,
  OrderedListIcon,
  RenameIcon,
  RowAboveIcon,
  RowBelowIcon,
  TableColumnIcon,
  TableRowIcon,
  TablesWideIcon,
  TableWideIcon,
  TaskListIcon,
  TasksDoneIcon,
  TasksOpenIcon,
  TrashIcon,
  type IconComponent,
} from "../../../ui/icons";
import {
  MenuItem,
  MenuItemBody,
  MenuRadioGroup,
  MenuSeparator,
  MenuSubmenu,
  MenuToggle,
} from "../../../ui/menu";
import { noteNameFromHeading } from "../header/heading-name";
import { LIST_KINDS, type ListKind } from "../formatting/list-kind";
import { parseImageAlt, type ImageFloat } from "../images/image-layout";
import { useOpenWebLink } from "../links/web-link";
import type { TableAction } from "../table/table-edit";
import { setNowrapColumns, useNowrapColumns } from "../table/nowrap-columns";
import {
  setWideTable,
  useWideTables,
  wideTablesPreference,
} from "../table/wide-tables";
import type { NoteName } from "../MarkdownEditor";
import type { EditorMenu } from "./use-editor-menu";

/*
 * The items of the menu of a note that depend on where it was opened: on
 * the first heading, a list, a web link, a drawn image, a
 * table or code. Each
 * group is there only on its target, first in the menu so it is seen at
 * once, and ends with a line.
 */

/** On the first heading: the name of the note from it, or it from the name. */
export function HeadingItems({
  menu,
  title,
}: {
  menu: EditorMenu;
  title: NoteName;
}) {
  const t = useT();
  const { heading } = menu.target;
  if (heading === null) return null;
  const name = noteNameFromHeading(heading.text);
  return (
    <>
      <MenuItem
        disabled={name === "" || name === title.name}
        onClick={() => menu.laterRename(name)}
      >
        <MenuItemBody icon={RenameIcon}>
          {t("editor.nameFromHeading")}
        </MenuItemBody>
      </MenuItem>
      <MenuItem
        disabled={heading.text === title.name}
        onClick={menu.headingFromName}
      >
        <MenuItemBody icon={InlineTitleIcon}>
          {t("editor.headingFromName")}
        </MenuItemBody>
      </MenuItem>
      <MenuSeparator />
    </>
  );
}

/**
 * In a list with tasks: tick them all, or untick them all. That list
 * only, with the lists nested in it, not the other lists of the note.
 */
export function TaskItems({ menu }: { menu: EditorMenu }) {
  const t = useT();
  const { tasks } = menu.target;
  if (tasks === null) return null;
  return (
    <>
      <MenuItem
        disabled={tasks.open === 0}
        onClick={() => menu.markAllTasks(true)}
      >
        <MenuItemBody icon={TasksDoneIcon}>
          {t("editor.tasksDone")}
        </MenuItemBody>
      </MenuItem>
      <MenuItem
        disabled={tasks.done === 0}
        onClick={() => menu.markAllTasks(false)}
      >
        <MenuItemBody icon={TasksOpenIcon}>
          {t("editor.tasksOpen")}
        </MenuItemBody>
      </MenuItem>
      <MenuSeparator />
    </>
  );
}

/** The kinds a list can be made of, as the menu names them. */
const LIST_ITEMS: Record<ListKind, [MessageKey, IconComponent]> = {
  bullet: ["editor.listToBullet", BulletListIcon],
  ordered: ["editor.listToOrdered", OrderedListIcon],
  task: ["editor.listToTask", TaskListIcon],
};

/**
 * In a list: make it bulleted, numbered or of tasks. The whole list with
 * those nested in it, as `TaskItems`.
 */
export function ListItems({ menu }: { menu: EditorMenu }) {
  const t = useT();
  const { list } = menu.target;
  if (list === null) return null;
  return (
    <>
      {LIST_KINDS.map((kind) => {
        const [label, icon] = LIST_ITEMS[kind];
        return (
          <MenuItem
            key={kind}
            disabled={!list.others.includes(kind)}
            onClick={() => menu.setListKind(kind)}
          >
            <MenuItemBody icon={icon}>{t(label)}</MenuItemBody>
          </MenuItem>
        );
      })}
      <MenuSeparator />
    </>
  );
}

/** On a web link or an email address: open it, or copy it. */
export function WebLinkItems({ menu }: { menu: EditorMenu }) {
  const t = useT();
  const openWebLink = useOpenWebLink();
  const { webLink } = menu.target;
  if (webLink === null) return null;
  return (
    <>
      {openWebLink !== null && (
        <MenuItem
          onClick={() =>
            openWebLink(webLink.url).catch((reason: unknown) =>
              log.error("Could not open a link", reason),
            )
          }
        >
          <MenuItemBody icon={webLink.email ? EmailIcon : OpenLinkIcon}>
            {t(webLink.email ? "editor.writeEmail" : "editor.openLink")}
          </MenuItemBody>
        </MenuItem>
      )}
      <MenuItem
        onClick={() =>
          menu.copyText(
            webLink.email ? webLink.url.replace(/^mailto:/i, "") : webLink.url,
          )
        }
      >
        <MenuItemBody icon={webLink.email ? CopyIcon : LinkIcon}>
          {t(webLink.email ? "editor.copyEmail" : "editor.copyLink")}
        </MenuItemBody>
      </MenuItem>
      <MenuSeparator />
    </>
  );
}

/** On a drawn image: the side of it the text goes round. */
export function ImageItems({ menu }: { menu: EditorMenu }) {
  const t = useT();
  const { image } = menu.target;
  if (image === null) return null;
  return (
    <>
      <MenuSubmenu
        icon={ImageWrapIcon}
        label={t("images.float")}
        className="min-w-40"
      >
        <MenuRadioGroup<ImageFloat | "none">
          value={parseImageAlt(image.alt).float ?? "none"}
          options={[
            ["none", t("images.floatNone")],
            ["left", t("images.floatLeft")],
            ["right", t("images.floatRight")],
          ]}
          onChange={(value) => menu.floatImage(value === "none" ? null : value)}
        />
      </MenuSubmenu>
      <MenuSeparator />
    </>
  );
}

/** The items of the submenus of a table, in groups split by a line. */
const TABLE_ITEMS: Record<"row" | "column", [TableAction, IconComponent][][]> =
  {
    row: [
      [
        ["rowAbove", RowAboveIcon],
        ["rowBelow", RowBelowIcon],
      ],
      [
        ["rowUp", MoveUpIcon],
        ["rowDown", MoveDownIcon],
      ],
      [
        ["rowDuplicate", CopyIcon],
        ["rowDelete", TrashIcon],
      ],
    ],
    column: [
      [
        ["columnLeft", ColumnLeftIcon],
        ["columnRight", ColumnRightIcon],
      ],
      [
        ["columnMoveLeft", MoveLeftIcon],
        ["columnMoveRight", MoveRightIcon],
      ],
      [
        ["columnDuplicate", CopyIcon],
        ["columnDelete", TrashIcon],
      ],
    ],
  };

/**
 * On a cell of a table, drawn or shown as Markdown: the submenus of its
 * row and its column add, move, duplicate and delete them, a column of
 * numbers is put first, and it or all
 * tables are stretched to the width of the note.
 */
export function TableItems({
  menu,
  readOnly,
  notePath,
}: {
  menu: EditorMenu;
  readOnly: boolean;
  notePath?: string;
}) {
  const t = useT();
  const wide = useWideTables(notePath);
  const nowrap = useNowrapColumns(notePath);
  const { table } = menu.target;
  if (table === null) return null;
  return (
    <>
      {!readOnly &&
        (["row", "column"] as const).map((part) => (
          <MenuSubmenu
            key={part}
            icon={part === "row" ? TableRowIcon : TableColumnIcon}
            label={t(`table.${part}`)}
          >
            {TABLE_ITEMS[part].map((group, index) => (
              <Menu.Group key={index}>
                {index > 0 && <MenuSeparator />}
                {group.map(([action, icon]) => (
                  <MenuItem
                    key={action}
                    className={icon === TrashIcon ? "text-danger" : undefined}
                    disabled={!table.actions[action]}
                    onClick={() => menu.editTable(action)}
                  >
                    <MenuItemBody icon={icon}>
                      {t(`table.${action}` as MessageKey)}
                    </MenuItemBody>
                  </MenuItem>
                ))}
              </Menu.Group>
            ))}
          </MenuSubmenu>
        ))}
      {!readOnly && (
        <MenuItem onClick={() => menu.editTable("numberRows")}>
          <MenuItemBody icon={OrderedListIcon}>
            {t("table.numberRows")}
          </MenuItemBody>
        </MenuItem>
      )}
      {notePath !== undefined && (
        <MenuToggle
          icon={TableWideIcon}
          // All of them stretched: this one is too.
          disabled={wide.all}
          checked={wide.all || wide.keys.includes(table.key)}
          onChange={(checked) => setWideTable(notePath, table.key, checked)}
        >
          {t("table.wide")}
        </MenuToggle>
      )}
      {notePath !== undefined && (
        <MenuToggle
          icon={ColumnNowrapIcon}
          // Several columns selected: on when all of them are.
          checked={table.columns.every((column) => nowrap.includes(column))}
          onChange={(checked) =>
            setNowrapColumns(notePath, table.columns, checked)
          }
        >
          {t("table.nowrap")}
        </MenuToggle>
      )}
      <MenuToggle
        icon={TablesWideIcon}
        checked={wide.all}
        onChange={wideTablesPreference.set}
      >
        {t("table.wideAll")}
      </MenuToggle>
      <MenuSeparator />
    </>
  );
}

/**
 * On inline code or a code block: that code alone, without its backticks
 * or fences, and in a block the line clicked or the lines selected.
 */
export function CodeItems({ menu }: { menu: EditorMenu }) {
  const t = useT();
  const stripping = copyCodeWithoutCommentsPreference.use();
  const { code } = menu.target;
  if (code === null) return null;
  const { bare } = code;
  /**
   * Copies `plain`, or `stripped`, the code without its comments, as the
   * settings say; Shift the other way. `stripped` is `null` where it is
   * the same.
   */
  const copy =
    (plain: string, stripped: string | null | undefined) =>
    (event: { shiftKey: boolean }) => {
      const without = stripping !== event.shiftKey;
      menu.copyText(without ? (stripped ?? plain) : plain);
    };
  // The items say so when they leave the comments out.
  const allBare = stripping && bare?.text != null;
  const linesBare = stripping && bare?.lines != null;
  const lineBare = stripping && bare?.line != null;
  return (
    <>
      <MenuItem onClick={copy(code.text, bare?.text)}>
        {/* "All" sets it apart from the line, in a block. */}
        <MenuItemBody icon={CodeIcon}>
          {t(
            !code.block
              ? "editor.copyCode"
              : allBare
                ? "editor.copyAllCodeBare"
                : "editor.copyAllCode",
          )}
        </MenuItemBody>
      </MenuItem>
      {code.lines !== null && code.lines.count > 1 ? (
        // Lines selected: they, in place of the line clicked.
        <MenuItem onClick={copy(code.lines.text, bare?.lines?.text)}>
          <MenuItemBody icon={CodeLineIcon}>
            {linesBare
              ? t("editor.copyCodeLinesBare", { count: bare!.lines!.count })
              : t("editor.copyCodeLines", { count: code.lines.count })}
          </MenuItemBody>
        </MenuItem>
      ) : (
        code.line !== null && (
          <MenuItem onClick={copy(code.line, bare?.line)}>
            <MenuItemBody icon={CodeLineIcon}>
              {t(lineBare ? "editor.copyCodeLineBare" : "editor.copyCodeLine")}
            </MenuItemBody>
          </MenuItem>
        )
      )}
      <MenuSeparator />
    </>
  );
}
