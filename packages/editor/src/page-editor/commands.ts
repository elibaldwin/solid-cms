import { FRAGMENT_TYPE, type Block, type RegionDef } from "@cms/core";
import type { MenuItem } from "@cms/ui";
import { ArrowDown, ArrowUp, ClipboardPaste, Component, Copy, CopyPlus, CornerLeftUp, SquarePen, Trash2, Unlink } from "@cms/ui/icons";
import type { PageSummary } from "../api";
import type { EditorContext, EditorExtensions } from "../extensions";
import type { Command } from "../shell/CommandPalette";
import { keysOf } from "../shell/keys";
import { canReview, hasChanges } from "../content/draft";
import { editRegionLabel } from "../shell/regions";
import { selectedInstance } from "./Inspector";
import type { Session } from "./session";
import type { Preset, Scheme } from "./viewport";

/** What the page editor's menus and palette act on: its session, and the editor's own actions. */
export interface PageActions {
  session: Session;
  id: string;
  basePath: string;
  isFragment(): boolean;
  /** Whether this is a layout region's fragment, which can't be deleted (LAYOUT-1). */
  isRegion: boolean;
  hasFragments: boolean;
  /** The layout regions the palette offers to edit (PREVIEW-4), and opening one. */
  regions(): RegionDef[];
  editRegion(name: string): void;
  label(name: string): string;
  pages(): PageSummary[];
  presets(): Preset[];
  extensions(): Required<EditorExtensions>;
  context: EditorContext;
  publish(): void;
  viewDraft(): void;
  duplicate(): void;
  leaveFor(url: string): void;
  editInPlace(instance: Block): void;
  openFragment(instance: Block): void;
  chooseScheme(scheme: Scheme): void;
  /** Whether the site declares a dark scheme to preview (SMALL-14). */
  schemes: boolean;
  show: {
    palette(): void;
    shortcuts(): void;
    naming(): void;
    scheduling(): void;
    deleting(): void;
    /** Asks before discarding (UNDO-1) or unpublishing (UNDO-4), saying what goes. */
    discarding(): void;
    unpublishing(): void;
    /** What the draft changes (DIFF-1). Publish asks first, in a dialog that opens the same review with Publish in it (CONFIRM-1). */
    changes(): void;
    leftTab(tab: "outline" | "insert"): void;
    rightTab(tab: "page"): void;
  };
}

/** The selected block's actions, in its toolbar's menu and on a right-click. */
export function blockMenu(actions: PageActions): MenuItem[] {
  const { session } = actions;
  const state = session.state;
  const instance = selectedInstance(session);
  return [
    ...(state.selected
      ? ([
          { label: "Select parent", icon: CornerLeftUp, disabled: !session.locate(state.selected)?.parent, onSelect: () => session.selectParent() },
          { label: "Move up", icon: ArrowUp, disabled: !session.canMove(-1), onSelect: () => session.moveBy(-1) },
          { label: "Move down", icon: ArrowDown, disabled: !session.canMove(1), onSelect: () => session.moveBy(1) },
          { separator: true },
          { label: "Duplicate", icon: CopyPlus, shortcut: keysOf("duplicate"), onSelect: () => session.duplicate() },
          { label: "Copy", icon: Copy, shortcut: keysOf("copy"), onSelect: () => session.copy() },
          { label: "Copy styles", onSelect: () => session.copyStyles() },
          { label: "Paste styles", disabled: !state.styleClipboard, onSelect: () => session.pasteStyles() },
          ...(actions.hasFragments
            ? ([
                { separator: true },
                ...(instance
                  ? ([
                      ...(actions.isFragment() ? [] : [{ label: "Edit fragment", icon: SquarePen, onSelect: () => actions.editInPlace(instance) }]),
                      { label: "Open fragment on its own", icon: Component, onSelect: () => actions.openFragment(instance) },
                      { label: "Detach from fragment", icon: Unlink, onSelect: () => session.detach() },
                    ] satisfies MenuItem[])
                  : []),
                { label: state.also.length > 0 ? `Create fragment from ${state.also.length + 1} blocks…` : "Create fragment…", icon: Component, onSelect: () => actions.show.naming() },
              ] satisfies MenuItem[])
            : []),
        ] satisfies MenuItem[])
      : []),
    { label: state.selected ? "Paste after" : "Paste", icon: ClipboardPaste, shortcut: keysOf("paste"), disabled: !session.hasClipboard(), onSelect: () => session.paste() },
    ...(state.selected ? ([{ separator: true }, { label: "Delete", icon: Trash2, shortcut: keysOf("remove"), danger: true, onSelect: () => session.remove() }] satisfies MenuItem[]) : []),
  ];
}

/** A page's or fragment's About screen (ABOUT-2). */
export const aboutUrl = (actions: Pick<PageActions, "basePath" | "id" | "isFragment" | "session">) =>
  `${actions.basePath}/content/${actions.isFragment() ? FRAGMENT_TYPE : (actions.session.state.doc?.type ?? "")}/${encodeURIComponent(actions.id)}`;

/** The page's own actions, under "More actions". */
export function pageMenu(actions: PageActions): MenuItem[] {
  const { session } = actions;
  const state = session.state;
  const fragment = actions.isFragment();
  return [
    { label: "See what changed", disabled: !canReview(state), onSelect: () => actions.show.changes() },
    { label: "Publish…", disabled: !hasChanges(state), onSelect: () => actions.publish() },
    // A pending save goes first, so the dialog speaks of the draft as it is.
    { label: "Discard draft…", disabled: !state.published || !state.draft, onSelect: () => void session.settle().then(() => actions.show.discarding()) },
    { label: "Unpublish…", disabled: !state.published, onSelect: () => actions.show.unpublishing() },
    { label: "Schedule…", onSelect: () => void session.save().then(() => actions.show.scheduling()) },
    { label: "Command palette", shortcut: keysOf("palette"), onSelect: () => actions.show.palette() },
    { label: "Keyboard shortcuts", shortcut: keysOf("help"), onSelect: () => actions.show.shortcuts() },
    { separator: true },
    // ABOUT-3: its history, what references it and the addresses that lead to it.
    { label: fragment ? "About this fragment" : "About this page", disabled: !state.doc, onSelect: () => actions.leaveFor(aboutUrl(actions)) },
    { label: fragment ? "Duplicate fragment" : "Duplicate page", onSelect: () => actions.duplicate() },
    ...(actions.isRegion ? [] : ([{ label: fragment ? "Delete fragment…" : "Delete page…", danger: true, onSelect: () => actions.show.deleting() }] satisfies MenuItem[])),
  ];
}

/** What ⌘K offers here: the page's actions, panels, preview sizes and schemes, blocks to insert, other pages. */
export function pageCommands(actions: PageActions): Command[] {
  const { session } = actions;
  const fragment = actions.isFragment();
  const go = (label: string, url: string, keywords?: string): Command => ({ id: `go-${url}`, group: "Go to", label, ...(keywords ? { keywords } : {}), run: () => actions.leaveFor(url) });
  return [
    ...(hasChanges(session.state) ? [{ id: "publish", group: "Action", label: "Publish…", run: () => actions.publish() }] : []),
    { id: "save", group: "Action", label: "Save draft", run: () => void session.save() },
    ...(canReview(session.state)
      ? [
          { id: "changes", group: "Action", label: "See what changed", keywords: "diff compare review", run: () => actions.show.changes() },
        ]
      : []),
    { id: "about", group: "Go to", label: fragment ? "About this fragment" : "About this page", keywords: "details history redirects addresses", run: () => actions.leaveFor(aboutUrl(actions)) },
    { id: "undo", group: "Action", label: "Undo", shortcut: keysOf("undo"), run: () => session.undo() },
    { id: "redo", group: "Action", label: "Redo", shortcut: keysOf("redo"), run: () => session.redo() },
    { id: "schedule", group: "Action", label: "Schedule…", run: () => void session.save().then(() => actions.show.scheduling()) },
    ...(fragment ? [] : [{ id: "view-draft", group: "Action", label: "View draft", run: () => actions.viewDraft() }]),
    ...actions.regions().map((region): Command => ({ id: `region-${region.name}`, group: "Action", label: editRegionLabel(region), keywords: "layout region every page", run: () => actions.editRegion(region.name) })),
    { id: "outline", group: "Show", label: "Outline", run: () => actions.show.leftTab("outline") },
    { id: "insert", group: "Show", label: "Insert panel", keywords: "blocks add", run: () => actions.show.leftTab("insert") },
    { id: "page", group: "Show", label: "Page fields", run: () => actions.show.rightTab("page") },
    { id: "shortcuts", group: "Help", label: "Keyboard shortcuts", shortcut: keysOf("help"), run: () => actions.show.shortcuts() },
    ...actions.presets().map((preset): Command => ({ id: `preset-${preset.name}`, group: "Preview", label: `${preset.name}, ${preset.width} wide`, keywords: "viewport size device", run: () => session.setViewport({ width: preset.width, height: preset.height ?? null }) })),
    ...(actions.schemes ? (["light", "dark", "system"] as const) : []).map((each): Command => ({ id: `scheme-${each}`, group: "Preview", label: each === "system" ? "Preview in the system's scheme" : `Preview in ${each}`, keywords: "color scheme theme", run: () => actions.chooseScheme(each) })),
    ...session.addable().map((name): Command => ({ id: `add-${name}`, group: "Insert", label: actions.label(name), keywords: `${name} block add`, run: () => session.add(name) })),
    ...actions
      .pages()
      .filter((each) => each.id !== actions.id)
      .map((each) => go(each.title || "Untitled", `${actions.basePath}/pages/${encodeURIComponent(each.id)}`, each.path)),
    go("All pages", actions.basePath),
    go("Scheduled", `${actions.basePath}/scheduled`),
    go("Assets", `${actions.basePath}/assets`),
  ];
}
