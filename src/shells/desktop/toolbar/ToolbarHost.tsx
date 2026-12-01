import { useCommandList } from "../../../features/commands/commands";
import { OPEN_PALETTE } from "../../../features/commands/use-command-palette";
import { TOGGLE_HOME, useStartShown } from "../../../features/workspace/home";
import { OPEN_RANDOM_NOTE } from "../../../features/random-note/use-random-note";
import { TOGGLE_GRAPH } from "../../../features/graph/use-graph-view";
import { useT } from "../../../features/i18n/i18n";
import {
  hiddenToolsPreference,
  setToolPlace,
  setToolShown,
  TOOLBAR_TOOLS,
  toolOrderPreference,
  useToolOrder,
} from "../../../features/settings/toolbar";
import { NotificationsButton } from "../../../features/notifications/NotificationsButton";
import { VaultMenu } from "./VaultMenu";
import { Toolbar } from "./Toolbar";
import type { ToolbarItem } from "./toolbar-item";
import { type SidebarViewState } from "../sidebar/use-sidebar-view";
import {
  BookmarkIcon,
  CommandsIcon,
  DraftsIcon,
  FolderIcon,
  GraphIcon,
  HomeIcon,
  NoteIcon,
  RandomNoteIcon,
  SlidersIcon,
  TabsIcon,
  TagsIcon,
  TrashIcon,
} from "../../../ui/icons";
import type { IconComponent } from "../../../ui/icons";

/**
 * The toolbar at the left edge: the views of the sidebar (the tabs, the
 * files, the bookmarks, the tags, the drafts and the trash), which show in the
 * sidebar and hide it when it shows them already, and a few commands,
 * each of which can be hidden (`hiddenToolsPreference`). The search of
 * the text has no button: Ctrl+Shift+F and the palette open it. At the
 * foot the notifications, the settings and the menu of the vault.
 */
export function ToolbarHost({
  open,
  sidebarOpen,
  sidebarView: { view, show },
  revealSidebar,
  toggleSidebar,
}: {
  open: boolean;
  sidebarOpen: boolean;
  sidebarView: SidebarViewState;
  revealSidebar: () => void;
  toggleSidebar: () => void;
}) {
  const t = useT();
  const all = useCommandList();
  const command = (id: string, icon: IconComponent): ToolbarItem[] => {
    const found = all.find((c) => c.id === id);
    return found === undefined
      ? []
      : [
          {
            id,
            label: found.title,
            shortcut: found.shortcut,
            icon,
            run: found.run,
          },
        ];
  };
  const sidebarItem = (
    which: SidebarViewState["view"],
    label: string,
    icon: IconComponent,
    shortcut?: string,
  ): ToolbarItem => {
    const shown = sidebarOpen && view === which;
    return {
      id: `sidebar.${which}`,
      label,
      shortcut,
      pressed: shown,
      icon,
      run: () => {
        if (shown) {
          toggleSidebar();
          return;
        }
        revealSidebar();
        show(which);
      },
    };
  };
  // Its id is still that of the button of the file explorer, which had
  // the bookmarks and the trash as tabs: the tools hidden are stored by id.
  const filesItem: ToolbarItem = {
    ...sidebarItem("files", t("shell.files"), FolderIcon),
    id: "sidebar.explorer",
  };
  const hidden = hiddenToolsPreference.use();
  const order = useToolOrder();
  const home = useStartShown();
  const tools = [
    ...command(TOGGLE_HOME, HomeIcon).map((item) => ({
      ...item,
      pressed: home,
    })),
    sidebarItem("tabs", t("shell.tabs"), TabsIcon),
    filesItem,
    sidebarItem("bookmarks", t("shell.bookmarks"), BookmarkIcon),
    sidebarItem("tags", t("shell.tags"), TagsIcon),
    sidebarItem("drafts", t("shell.drafts"), DraftsIcon),
    sidebarItem("trash", t("shell.trash"), TrashIcon),
    ...command("switcher.open", NoteIcon),
    ...command(OPEN_RANDOM_NOTE, RandomNoteIcon),
    ...command(TOGGLE_GRAPH, GraphIcon),
    ...command(OPEN_PALETTE, CommandsIcon),
  ];
  // In the order the user put them in; a tool without a command yet stays
  // out until it has one.
  const items = order.flatMap((id) => tools.filter((tool) => tool.id === id));
  return (
    <Toolbar
      open={open}
      hidden={new Set(hidden)}
      onShowItem={setToolShown}
      onMoveItem={setToolPlace}
      reordered={order.some((id, index) => id !== TOOLBAR_TOOLS[index]?.id)}
      onResetOrder={() => toolOrderPreference.reset()}
      items={items}
      footerStart={<NotificationsButton />}
      footer={[...command("settings.open", SlidersIcon)]}
      footerEnd={<VaultMenu />}
    />
  );
}
