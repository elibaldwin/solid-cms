import { FRAGMENT, FRAGMENT_TYPE, fragmentIdOf, schemeAttribute, validateBlocks, validateEntry, type Block, type FragmentParam, type Issue, type ViewportPreset } from "@cms/core";
import type { RichEditor } from "@cms/richtext";
import { PREVIEW_BRIDGE, PREVIEW_READY, type PreviewBridge } from "@cms/solid";
import { Button, Callout, EmptyState, IconButton, Menu, MenuAt, Panel, Section, Skeleton, Tabs, useToast, type MenuItem } from "@cms/ui";
import { ArrowDown, ArrowUp, ClipboardPaste, Component, Copy, CopyPlus, CornerLeftUp, Ellipsis, ExternalLink, MousePointerClick, PanelLeft, PanelRight, Redo2, SquarePen, Trash2, Undo2, Unlink } from "@cms/ui/icons";
import { For, Loading, Match, Show, Switch, createEffect, createMemo, createSignal, createStore, deep, onSettled, snapshot, untrack } from "solid-js";
import type { PageSummary } from "./api";
import { Brand } from "./AppShell";
import { Canvas } from "./Canvas";
import { useEnv } from "./env";
import { extensionsOf, type EditorContext } from "./extensions";
import type { FieldContext } from "./fields/FieldInput";
import { CreateFragmentDialog, FragmentBanner, FragmentParams, InstancePanel } from "./FragmentPanel";
import { ScheduleDialog } from "./ScheduleDialog";
import { CommandPalette, ShortcutsDialog, type Command } from "./CommandPalette";
import { InsertPanel } from "./InsertPanel";
import { componentLabel, describeIssue, slotLabel } from "./labels";
import { Outline } from "./Outline";
import { DeletePageDialog } from "./PageDialogs";
import { PropsPanel } from "./PropsPanel";
import { AnchorField } from "./AnchorField";
import { createSession, type SessionState } from "./session";
import { PublicationBadge } from "./Status";
import { StylePanel } from "./style/StylePanel";
import { breakpointsPx, presetsOf, readView, writeView, type Preset, type Scheme } from "./viewport";
import { ViewportControls } from "./ViewportControls";
import { focusField } from "./fields/focus";

const saveLabels: Record<SessionState["save"], string> = {
  clean: "No changes",
  dirty: "Unsaved changes",
  saving: "Saving…",
  saved: "Draft saved",
  failed: "Not saved",
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const LAYOUT_KEY = "cms-layout";
interface Layout {
  left: number;
  right: number;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
}
const storedLayout = (): Layout => {
  const fallback = { left: 260, right: 300, leftCollapsed: false, rightCollapsed: false };
  try {
    return { ...fallback, ...(JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "{}") as Partial<Layout>) };
  } catch {
    return fallback;
  }
};

type Box = { left: number; top: number; width: number; height: number; bar: number };
const sameBox = (a: Box | null, b: Box | null) => a === b || (!!a && !!b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height && a.bar === b.bar);

/**
 * The visual editor for one page: outline and palette, live preview, and the inspector, around one editing session.
 * A fragment is edited the same way, by itself or, with `within`, in place: the page it was opened from stays on
 * the canvas, and the session is the fragment's, shown through one instance of it.
 */
export function PageEditor(props: { id: string; within?: { page: string; instance: string } | undefined }) {
  const env = useEnv();
  // Which entry this is, and where it was opened from, is fixed for the editor's life: a different one is a different editor.
  const within = untrack(() => props.within);
  // The view starts from the editor's URL when it carries one (a shared link), otherwise at the first preset, fitted.
  const linked = readView(location.search);
  const saved = () => (Array.isArray(env.preference("viewports")) ? (env.preference("viewports") as ViewportPreset[]) : []);
  const presets = createMemo(() => presetsOf(env.config, saved()));
  const first = presetsOf(env.config)[0];
  const session = createSession(() => ({ id: props.id, config: env.config, api: env.api }), {
    viewport: linked.viewport ?? { width: first?.width ?? 1440, height: first?.height ?? null },
    zoom: linked.zoom ?? "fit",
    scheme: linked.scheme ?? "system",
    breakpoints: breakpointsPx(env.config),
  });
  const state = session.state;
  const breakpoints = () => breakpointsPx(env.config);
  const [systemDark, setSystemDark] = createSignal(window.matchMedia("(prefers-color-scheme: dark)").matches);
  // "System" follows the operating system, not the editor's theme, so it is resolved here rather than inherited.
  const scheme = () => (state.scheme === "system" ? (systemDark() ? "dark" : "light") : state.scheme);
  const chooseScheme = (next: Scheme) => {
    session.setScheme(next);
    env.setPreference("previewScheme", next);
  };
  let frame: HTMLIFrameElement | undefined;
  let stage: HTMLDivElement | undefined;
  let toolbar: HTMLDivElement | undefined;
  const [bridge, setBridge] = createSignal<PreviewBridge>();
  const [leftTab, setLeftTab] = createSignal<"outline" | "insert">("outline");
  const [rightTab, setRightTab] = createSignal<"content" | "style" | "page">("page");
  const [menuAt, setMenuAt] = createSignal<{ x: number; y: number } | null>(null);
  // Rich text that is being edited in place on the canvas. Its toolbar is the one in the Content tab.
  const [canvasRich, setCanvasRich] = createSignal<{ block: string; prop: string; editor: RichEditor } | null>(null);
  // The same fact for the document's own event listener, which is not a reactive scope.
  let richOnCanvas: { end: () => void } | undefined;
  // The selected block's box, in the canvas stage's coordinates, for the toolbar drawn over it.
  const [selectedBox, setSelectedBox] = createSignal<Box | null>(null);
  const [canvasScale, setCanvasScale] = createSignal(1);
  const [layout, setLayout] = createStore<Layout>(storedLayout());
  const changeLayout = (change: Partial<Layout>) => {
    setLayout((draft) => {
      Object.assign(draft, change);
    });
    localStorage.setItem(LAYOUT_KEY, JSON.stringify({ ...snapshot(layout), ...change }));
  };

  onSettled(() => {
    let active = true;
    const stop: (() => void)[] = [];
    const preview = new Promise<PreviewBridge>((resolve) => {
      const take = () => {
        const found = (frame?.contentWindow as unknown as Record<string, PreviewBridge | undefined> | null)?.[PREVIEW_BRIDGE];
        if (found) resolve(found);
      };
      const onMessage = (event: MessageEvent) => {
        if (event.source === frame?.contentWindow && event.data === PREVIEW_READY) take();
      };
      window.addEventListener("message", onMessage);
      stop.push(() => window.removeEventListener("message", onMessage));
      take();
    });

    const onKey = (event: KeyboardEvent) => {
      // ⌘K opens the palette from anywhere, a field being typed in included.
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) {
        event.preventDefault();
        void openPalette();
        return;
      }
      // Escape deselects from anywhere. Other shortcuts stay out of the way while a field is being typed in.
      if (isTyping(event.target) && event.key !== "Escape") return;
      // An open menu, popover or dialog handles its own keys, Escape included.
      if (document.querySelector('[popover="auto"]:popover-open, dialog[open]')) return;
      if (event.key === "?") {
        event.preventDefault();
        setShortcuts(true);
        return;
      }
      if (session.key({ key: event.key, meta: event.metaKey || event.ctrlKey, shift: event.shiftKey })) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    stop.push(() => window.removeEventListener("keydown", onKey));
    // Editing text on the canvas ends when attention goes anywhere but its toolbar and that toolbar's dialogs.
    const leaveRich = (event: PointerEvent) => {
      if (richOnCanvas && !(event.target as Element | null)?.closest?.("[data-cms-rich-ui]")) richOnCanvas.end();
    };
    document.addEventListener("pointerdown", leaveRich, true);
    stop.push(() => document.removeEventListener("pointerdown", leaveRich, true));
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => setSystemDark(system.matches);
    system.addEventListener("change", onSystem);
    stop.push(() => system.removeEventListener("change", onSystem));

    // The toolbar follows the selected block as the preview scrolls, resizes and changes.
    let handle = requestAnimationFrame(function tick() {
      const selected = state.selected;
      const inPreview = selected ? found?.rectOf(selected) : null;
      const frameBox = frame?.getBoundingClientRect();
      const stageBox = stage?.getBoundingClientRect();
      // The preview may be drawn zoomed: its boxes are in its own pixels, the stage's in the editor's.
      const zoom = frame && frameBox && frame.offsetWidth > 0 ? frameBox.width / frame.offsetWidth : 1;
      const next =
        inPreview && frameBox && stageBox
          ? {
              left: inPreview.left * zoom + frameBox.left - stageBox.left + (stage?.scrollLeft ?? 0),
              top: inPreview.top * zoom + frameBox.top - stageBox.top + (stage?.scrollTop ?? 0),
              width: inPreview.width * zoom,
              height: inPreview.height * zoom,
              // The toolbar's own width, so it can be kept whole beside a block that is narrower than it.
              bar: toolbar?.offsetWidth ?? 0,
            }
          : null;
      if (!sameBox(next, selectedBox())) setSelectedBox(next);
      handle = requestAnimationFrame(tick);
    });
    stop.push(() => cancelAnimationFrame(handle));

    let found: PreviewBridge | undefined;
    void preview.then(async (ready) => {
      if (!active) return;
      found = ready;
      setBridge(ready);
      if (within) {
        // The page goes on the canvas as it is saved, and the preview is told which instance the editing is about.
        const host = await env.api.loadPage(within.page);
        if (host) {
          const { blocks: hostBlocks, ...hostFields } = host.data;
          await ready.load({ type: host.type, fields: hostFields, blocks: (hostBlocks as Block[] | undefined) ?? [] }, host.resolved, host.fragments);
          ready.setScope({ instance: within.instance, fragment: untrack(() => props.id) });
        }
      }
      await session.load(ready);
      if (session.state.doc?.type === FRAGMENT_TYPE) void env.api.fragmentPages(untrack(() => props.id)).then(setUsedOn);
      stop.push(
        ready.on((event) => {
          if (event.type === "select") session.select(event.block);
          if (event.type === "key") session.key(event);
          if (event.type === "inlineEnd") session.breakHistory();
          if (event.type === "rich") {
            setCanvasRich(event.editor ? { block: event.block, prop: event.prop, editor: event.editor } : null);
            richOnCanvas = event.editor ? { end: () => ready.endRich() } : undefined;
            if (event.editor) setRightTab("content");
          }
          // The value was made in the preview's window. A copy made here is this window's own plain objects, which is what a server function accepts.
          if (event.type === "inline") session.dispatch({ type: "setProp", block: event.block, path: [event.prop], value: JSON.parse(JSON.stringify(event.value)) as unknown }, true);
          if (event.type === "drop") session.drop({ type: blockType(event.block), id: event.block }, event.target);
          if (event.type === "context") {
            session.select(event.block);
            const box = frame?.getBoundingClientRect();
            const zoom = frame && box && frame.offsetWidth > 0 ? box.width / frame.offsetWidth : 1;
            setMenuAt({ x: (box?.left ?? 0) + event.x * zoom, y: (box?.top ?? 0) + event.y * zoom });
          }
        }),
      );
    });

    return () => {
      active = false;
      for (const dispose of stop) dispose();
    };
  });

  // The preview's outlines take the editor's colors, whatever theme and branding are in effect.
  createEffect(
    () => [bridge(), env.theme()] as const,
    ([ready]) => {
      if (!ready) return;
      const handle = requestAnimationFrame(() => {
        const tokens = getComputedStyle(document.documentElement);
        const token = (name: string) => tokens.getPropertyValue(name).trim();
        ready.setTheme({
          "--cms-overlay-accent": token("--cms-accent"),
          "--cms-overlay-accent-contrast": token("--cms-accent-contrast"),
          "--cms-overlay-danger": token("--cms-danger-fill"),
          "--cms-overlay-fragment": token("--cms-fragment"),
          "--cms-overlay-surface": token("--cms-surface"),
          "--cms-overlay-font": `${token("--cms-weight-medium")} ${token("--cms-text-xs")}/${token("--cms-leading-tight")} ${token("--cms-font")}`,
        });
      });
      return () => cancelAnimationFrame(handle);
    },
  );
  // Selecting a block brings its content forward; with nothing selected the inspector shows the page.
  createEffect(
    () => [bridge(), canvasScale()] as const,
    ([ready, scale]) => {
      ready?.setTheme({ "--cms-overlay-unzoom": String(1 / scale) });
    },
  );
  // The site's own color-scheme switch, for hosts that declared one: per-scheme tokens follow it as well as the media query.
  createEffect(
    () => [bridge(), scheme()] as const,
    ([ready, resolved]) => {
      const attribute = schemeAttribute(env.config);
      if (ready && attribute) ready.setRootAttribute(attribute, resolved);
    },
  );
  // The user's last choice of preview scheme applies unless the link they opened asks for one.
  createEffect(
    () => env.preference("previewScheme"),
    (stored) => {
      if (!linked.scheme && (stored === "light" || stored === "dark" || stored === "system")) session.setScheme(stored);
    },
  );
  // The view is kept in the URL, so a copied link opens on the same size, zoom and scheme.
  createEffect(
    () => writeView(location.search, { viewport: { width: state.viewport.width, height: state.viewport.height }, zoom: state.zoom, scheme: state.scheme }),
    (search) => {
      env.router.replace(`${location.pathname}${search}`);
    },
  );
  const hasSelection = createMemo(() => state.selected !== null);
  createEffect(hasSelection, (selected) => {
    setRightTab((tab) => (selected ? (tab === "page" ? "content" : tab) : "page"));
  });

  const isFragment = () => state.doc?.type === FRAGMENT_TYPE;
  const [usedOn, setUsedOn] = createSignal<PageSummary[]>();
  const title = () => ((isFragment() ? state.doc?.fields.name : state.doc?.fields.title) as string | undefined) ?? "";
  const fragmentUrl = (id: string) => `${env.basePath}/fragments/${encodeURIComponent(id)}`;
  // SAFE-5: every way out (a link, the breadcrumb, the command palette, Back) saves what is pending first, and stays,
  // saying why, if something would still be lost. Closing or reloading the tab asks the browser to warn instead.
  const leaveGuard = async () => {
    await session.settle();
    if (!session.unsaved()) return true;
    toast?.show({ title: "Not left: this page has unsaved changes", description: state.conflict ? "Someone else saved this page. Reload it, or copy your changes, first." : "Fix the problems listed on the page, or undo them, first.", tone: "warning" });
    return false;
  };
  onSettled(() => {
    const unguard = env.router.beforeLeave(leaveGuard);
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!session.unsaved()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      unguard();
      window.removeEventListener("beforeunload", onUnload);
    };
  });
  const leaveFor = (url: string) => env.router.navigate(url);
  // "Edit fragment": the fragment's own session, with this page left on the canvas. Inside a fragment there is no page to leave there.
  const editInPlace = (instance: Block) => {
    const fragment = fragmentIdOf(instance);
    if (fragment) void leaveFor(`${env.basePath}/pages/${encodeURIComponent(props.id)}/fragments/${encodeURIComponent(instance.id)}/${encodeURIComponent(fragment)}`);
  };
  const openFragment = (instance: Block) => {
    const fragment = fragmentIdOf(instance);
    if (fragment) void leaveFor(fragmentUrl(fragment));
  };
  const [naming, setNaming] = createSignal(false);
  const [scheduling, setScheduling] = createSignal(false);
  const [palette, setPalette] = createSignal(false);
  const [shortcuts, setShortcuts] = createSignal(false);
  const [pages, setPages] = createSignal<PageSummary[]>([]);
  const openPalette = async () => {
    setPages(await env.api.listPages());
    setPalette(true);
  };
  /** Makes a fragment of the selection. Resolves with what went wrong, if anything did. */
  const createFragment = async (name: string) => {
    const made = await session.createFragment(name);
    return made.ok ? undefined : made.message;
  };
  const selectedInstance = () => {
    const block = session.selectedBlock();
    return block?.type === FRAGMENT ? block : undefined;
  };
  // For a block inside the fragment being edited: which of its props are offered as parameters.
  const paramsOf = (block: Block) => ({
    has: (name: string) => ((state.doc?.fields.params as FragmentParam[] | undefined) ?? []).some((param) => param.block === block.id && param.prop === name),
    toggle: (name: string, label: string) => session.toggleParam(block.id, name, label),
  });
  // The tab is opened inside the click, before the link exists, so the browser doesn't treat it as a pop-up.
  const viewDraft = async () => {
    const tab = window.open("about:blank", "_blank");
    const link = await session.previewLink();
    // The draft opens in the scheme it was being previewed in.
    if (link) tab?.location.replace(state.scheme === "system" ? link : `${link}&scheme=${state.scheme}`);
    else tab?.close();
  };
  const savePreset = (name: string) => env.setPreference("viewports", [...saved(), { name, width: state.viewport.width, ...(state.viewport.height ? { height: state.viewport.height } : {}) }]);
  const removePreset = (preset: Preset) => env.setPreference("viewports", saved().filter((candidate) => candidate.name !== preset.name));
  const blockType = (id: string) => session.pathTo(id).at(-1)?.type ?? "";
  const fragmentName = (block: Block | undefined) => {
    const fragment = block?.type === FRAGMENT ? fragmentIdOf(block) : undefined;
    return fragment === undefined ? undefined : (state.fragments[fragment]?.name ?? state.library.find((known) => known.id === fragment)?.name ?? "Fragment");
  };
  const labelOf = (block: Block) => fragmentName(block) ?? componentLabel(env.config, block.type);
  const blockLabel = (id: string) => {
    const block = session.pathTo(id).at(-1);
    return block ? labelOf(block) : "";
  };

  // The same validators the server runs on save, applied to what is being edited, as it is edited.
  const relative = (issues: Issue[], prefix: string) =>
    issues.filter((issue) => issue.path.startsWith(prefix)).map((issue) => ({ ...issue, path: issue.path.slice(prefix.length) }));
  const blockIssues = createMemo(() => {
    const block = session.selectedBlock();
    // `deep` subscribes to every nested value; `snapshot` alone reads without tracking.
    return block ? relative(validateBlocks(env.config, [snapshot(deep(block)) as Block]), `blocks/${block.id}/`) : [];
  });
  const pageIssues = createMemo(() =>
    state.doc ? validateEntry(env.config, state.doc.type, { ...(snapshot(deep(state.doc.fields)) as Record<string, unknown>), blocks: [] }) : [],
  );
  // What plugins' panels and toolbar actions work with. The getters read the live store.
  const extensions = () => extensionsOf(env.config);
  const editorContext: EditorContext = {
    get config() {
      return env.config;
    },
    get type() {
      return state.doc?.type ?? "";
    },
    get fields() {
      return state.doc?.fields ?? {};
    },
    get blocks() {
      return state.doc?.blocks ?? [];
    },
    get selected() {
      return session.selectedBlock();
    },
    dispatch: (op) => session.dispatch(op),
  };
  // What field inputs are given, as two objects that last as long as the editor does. Made anew on every edit, they
  // would look like a new config and API to every picker, and each would ask the server again for what it has.
  const pageContext: FieldContext = {
    config: env.config,
    api: env.api,
    get issues() {
      return pageIssues();
    },
  };
  const blockContext: FieldContext = {
    config: env.config,
    api: env.api,
    get issues() {
      return blockIssues();
    },
    rich(path) {
      const editing = canvasRich();
      return editing && editing.block === state.selected && editing.prop === path ? editing.editor : undefined;
    },
  };
  const pageFields = () => {
    const { blocks: _blocks, ...fields } = env.config.types.get(state.doc?.type ?? "")?.fields ?? {};
    // A fragment's parameters are chosen on its blocks, and listed under its name.
    if (isFragment()) delete (fields as Record<string, unknown>).params;
    return fields;
  };
  const targetLabel = () => {
    if (state.target) return `into ${blockLabel(state.target.parent)} ${slotLabel(state.target.slot).toLowerCase()}`;
    return state.selected ? `after ${blockLabel(state.selected)}` : "at the end of the page";
  };
  const blockMenu = (): MenuItem[] => [
    ...(state.selected
      ? ([
          { label: "Select parent", icon: CornerLeftUp, disabled: !session.locate(state.selected)?.parent, onSelect: () => session.selectParent() },
          { label: "Move up", icon: ArrowUp, disabled: !session.canMove(-1), onSelect: () => session.moveBy(-1) },
          { label: "Move down", icon: ArrowDown, disabled: !session.canMove(1), onSelect: () => session.moveBy(1) },
          { separator: true },
          { label: "Duplicate", icon: CopyPlus, shortcut: "⌘D", onSelect: () => session.duplicate() },
          { label: "Copy", icon: Copy, shortcut: "⌘C", onSelect: () => session.copy() },
          { label: "Copy styles", onSelect: () => session.copyStyles() },
          { label: "Paste styles", disabled: !state.styleClipboard, onSelect: () => session.pasteStyles() },
          ...(env.config.types.has(FRAGMENT_TYPE)
            ? ([
                { separator: true },
                ...(selectedInstance()
                  ? ([
                      ...(isFragment() ? [] : [{ label: "Edit fragment", icon: SquarePen, onSelect: () => editInPlace(selectedInstance()!) }]),
                      { label: "Open fragment by itself", icon: Component, onSelect: () => openFragment(selectedInstance()!) },
                      { label: "Detach from fragment", icon: Unlink, onSelect: () => session.detach() },
                    ] satisfies MenuItem[])
                  : []),
                { label: state.also.length > 0 ? `Create fragment from ${state.also.length + 1} blocks…` : "Create fragment…", icon: Component, onSelect: () => setNaming(true) },
              ] satisfies MenuItem[])
            : []),
        ] satisfies MenuItem[])
      : []),
    { label: state.selected ? "Paste after" : "Paste", icon: ClipboardPaste, shortcut: "⌘V", disabled: !session.hasClipboard(), onSelect: () => session.paste() },
    ...(state.selected ? ([{ separator: true }, { label: "Delete", icon: Trash2, shortcut: "⌫", danger: true, onSelect: () => session.remove() }] satisfies MenuItem[]) : []),
  ];
  const toast = useToast();
  /** From a problem with one of the page's own fields: to the Page tab, at that field. */
  const goToField = (path: string) => {
    setRightTab("page");
    requestAnimationFrame(() => focusField(path));
  };
  const [deleting, setDeleting] = createSignal(false);
  const duplicate = async () => {
    const made = await env.api.duplicateEntry(props.id);
    if (made.ok) env.router.navigate(isFragment() ? fragmentUrl(made.id) : `${env.basePath}/pages/${encodeURIComponent(made.id)}`);
    else toast?.show({ title: "Not copied", description: made.issues.map((issue) => issue.message).join("; "), tone: "danger" });
  };
  const pageMenu = (): MenuItem[] => [
    { label: "Discard draft", disabled: !state.published || !state.draft, onSelect: () => void session.discard().then(() => toast?.show({ title: "Draft discarded", description: "The page is as it was last published." })) },
    { label: "Unpublish", disabled: !state.published, onSelect: () => void session.unpublish().then((ok) => ok && toast?.show({ title: "Unpublished", description: "Visitors no longer see this page.", tone: "success" })) },
    { label: "Schedule…", onSelect: () => void session.save().then(() => setScheduling(true)) },
    { label: "Command palette", shortcut: "⌘K", onSelect: () => void openPalette() },
    { label: "Keyboard shortcuts", shortcut: "?", onSelect: () => setShortcuts(true) },
    { separator: true },
    ...(isFragment() ? ([{ label: "Details and history", onSelect: () => void leaveFor(`${env.basePath}/content/${FRAGMENT_TYPE}/${encodeURIComponent(props.id)}`) }] satisfies MenuItem[]) : []),
    { label: isFragment() ? "Duplicate fragment" : "Duplicate page", onSelect: () => void duplicate() },
    { label: isFragment() ? "Delete fragment…" : "Delete page…", danger: true, onSelect: () => setDeleting(true) },
  ];
  /** What ⌘K offers here: the page's actions, panels, preview sizes and schemes, blocks to insert, other pages. */
  const commands = (): Command[] => {
    const published = () => toast?.show({ title: "Published", description: "Visitors see this version now.", tone: "success" });
    const go = (label: string, url: string, keywords?: string): Command => ({ id: `go-${url}`, group: "Go to", label, ...(keywords ? { keywords } : {}), run: () => void leaveFor(url) });
    return [
      { id: "publish", group: "Action", label: "Publish", run: () => void session.publish().then((ok) => ok && published()) },
      { id: "save", group: "Action", label: "Save draft", run: () => void session.save() },
      { id: "undo", group: "Action", label: "Undo", shortcut: "⌘Z", run: () => session.undo() },
      { id: "redo", group: "Action", label: "Redo", shortcut: "⇧⌘Z", run: () => session.redo() },
      { id: "schedule", group: "Action", label: "Schedule…", run: () => void session.save().then(() => setScheduling(true)) },
      ...(isFragment() ? [] : [{ id: "view-draft", group: "Action", label: "View draft", run: () => void viewDraft() }]),
      // Plugins' actions, as in the toolbar.
      ...(isFragment() ? [] : extensions().actions.map((action): Command => ({ id: `plugin-${action.id}`, group: "Action", label: action.label, run: () => action.run(editorContext) }))),
      { id: "outline", group: "Show", label: "Outline", run: () => setLeftTab("outline") },
      { id: "insert", group: "Show", label: "Insert panel", keywords: "blocks add", run: () => setLeftTab("insert") },
      { id: "page", group: "Show", label: "Page fields", run: () => setRightTab("page") },
      { id: "shortcuts", group: "Help", label: "Keyboard shortcuts", shortcut: "?", run: () => setShortcuts(true) },
      ...presets().map((preset): Command => ({ id: `preset-${preset.name}`, group: "Preview", label: `${preset.name}, ${preset.width} wide`, keywords: "viewport size device", run: () => session.setViewport({ width: preset.width, height: preset.height ?? null }) })),
      ...(["light", "dark", "system"] as const).map((each): Command => ({ id: `scheme-${each}`, group: "Preview", label: each === "system" ? "Preview in the system's scheme" : `Preview in ${each}`, keywords: "color scheme theme", run: () => chooseScheme(each) })),
      ...session.addable().map((name): Command => ({ id: `add-${name}`, group: "Insert", label: componentLabel(env.config, name), keywords: `${name} block add`, run: () => session.add(name) })),
      ...pages()
        .filter((each) => each.id !== props.id)
        .map((each) => go(each.title || "Untitled", `${env.basePath}/pages/${encodeURIComponent(each.id)}`, each.path)),
      go("All pages", env.basePath),
      go("Scheduled", `${env.basePath}/scheduled`),
      go("Assets", `${env.basePath}/assets`),
    ];
  };
  // Above the block when there is room, otherwise tucked inside its top edge. Always within the stage.
  const toolbarStyle = () => {
    const box = selectedBox();
    if (!box) return undefined;
    const room = 36;
    const scrolled = stage?.scrollTop ?? 0;
    return {
      top: `${Math.max(scrolled + 4, box.top - scrolled >= room ? box.top - room + 4 : box.top + 4)}px`,
      // It is placed by its right edge. Against the left of the stage it would be cut off, so it stops there.
      left: `${Math.max(box.bar + 4, box.left + box.width)}px`,
    };
  };
  const visible = () => {
    const box = selectedBox();
    const scrolled = stage?.scrollTop ?? 0;
    return !!box && box.top + box.height > scrolled && box.top < scrolled + (stage?.clientHeight ?? 0);
  };

  return (
    <div class="cms-editor">
      <header class="cms-topbar">
        <div class="cms-topbar-start">
          <IconButton icon={PanelLeft} label={layout.leftCollapsed ? "Show structure" : "Hide structure"} pressed={!layout.leftCollapsed} onClick={() => changeLayout({ leftCollapsed: !layout.leftCollapsed })} />
          <nav class="cms-crumbs" aria-label="Breadcrumb">
            <a class="cms-crumb-home" {...env.router.link(isFragment() ? `${env.basePath}/content/${FRAGMENT_TYPE}` : env.basePath)}>
              <Brand />
              <span class="cms-sr-only">{isFragment() ? "Fragments" : "Pages"}</span>
            </a>
            <span class="cms-crumb-sep" aria-hidden="true">
              ›
            </span>
            <h1 class="cms-crumb-current">{title() || "Untitled"}</h1>
          </nav>
          <PublicationBadge class="cms-publication" published={state.published} draft={state.draft} unpublishedLabel="Not published" />
          <span class="cms-save-state" role="status" data-state={state.conflict ? "conflict" : state.save}>
            {state.conflict ? "Changed elsewhere" : saveLabels[state.save]}
          </span>
        </div>
        <div class="cms-topbar-center">
          <ViewportControls session={session} presets={presets()} onSavePreset={savePreset} onRemovePreset={removePreset} onScheme={chooseScheme} />
        </div>
        <div class="cms-topbar-end">
          <IconButton icon={Undo2} label="Undo" shortcut="⌘Z" disabled={state.undoable === 0} onClick={() => session.undo()} />
          <IconButton icon={Redo2} label="Redo" shortcut="⇧⌘Z" disabled={state.redoable === 0} onClick={() => session.redo()} />
          <span class="cms-topbar-divider" aria-hidden="true" />
          {/* Plugins extend pages. A fragment has no address, title or search listing for them to work on. */}
          <For each={isFragment() ? [] : extensions().actions}>
            {(action) => (
              <Button variant="ghost" disabled={state.status !== "ready"} onClick={() => action.run(editorContext)}>
                {action.label}
              </Button>
            )}
          </For>
          <Show when={!state.conflict && (state.save === "dirty" || state.save === "failed")}>
            <Button variant="ghost" onClick={() => void session.save()}>
              Save draft
            </Button>
          </Show>
          <Show when={!isFragment()}>
            <Button variant="ghost" icon={ExternalLink} disabled={state.status !== "ready"} onClick={() => void viewDraft()}>
              View draft
            </Button>
          </Show>
          <Menu label="Page actions" placement="bottom-end" items={pageMenu()} trigger={(trigger) => <IconButton icon={Ellipsis} label="More actions" {...trigger} />} />
          <DeletePageDialog
            page={deleting() ? { id: props.id, title: title() } : null}
            noun={isFragment() ? "fragment" : "page"}
            onClose={() => setDeleting(false)}
            onDeleted={() => env.router.navigate(isFragment() ? `${env.basePath}/content/${FRAGMENT_TYPE}` : env.basePath, { force: true })}
          />
          <ScheduleDialog open={scheduling()} entry={props.id} title={title() || "Untitled"} onClose={() => setScheduling(false)} />
          <CommandPalette open={palette()} commands={commands} onClose={() => setPalette(false)} />
          <ShortcutsDialog open={shortcuts()} onClose={() => setShortcuts(false)} />
          <CreateFragmentDialog
            open={naming()}
            count={state.also.length + 1}
            onClose={() => setNaming(false)}
            onCreate={createFragment}
          />
          <Button variant="primary" disabled={state.status !== "ready"} onClick={() => void session.publish().then((ok) => ok && toast?.show({ title: "Published", description: "Visitors see this version now.", tone: "success" }))}>
            Publish
          </Button>
          <IconButton icon={PanelRight} label={layout.rightCollapsed ? "Show properties" : "Hide properties"} pressed={!layout.rightCollapsed} onClick={() => changeLayout({ rightCollapsed: !layout.rightCollapsed })} />
        </div>
      </header>

      <div class="cms-workspace">
        <Panel side="left" label="Structure" size={layout.left} collapsed={layout.leftCollapsed} onResize={(left) => changeLayout({ left })} onCollapse={() => changeLayout({ leftCollapsed: true })}>
          <Tabs
            label="Structure"
            fill
            value={leftTab()}
            onChange={setLeftTab}
            tabs={[
              { value: "outline", label: "Outline" },
              { value: "insert", label: "Insert" },
            ]}
          >
            <Switch>
              <Match when={state.status === "loading"}>
                <div class="cms-pad">
                  <Skeleton lines={5} />
                </div>
              </Match>
              <Match when={state.status === "missing"}>
                <EmptyState size="sm" title={within || isFragment() ? "This fragment doesn't exist." : "This page doesn't exist."} description="It may have been deleted." />
              </Match>
              <Match when={leftTab() === "insert"}>
                <InsertPanel config={env.config} session={session} frame={() => frame} target={targetLabel()} />
              </Match>
              <Match when={state.doc}>
                {(doc) => (
                  <Show when={doc().blocks.length > 0} fallback={<EmptyState size="sm" title={isFragment() ? "An empty fragment" : "An empty page"} description="Add the first block from the Insert tab." />}>
                    <Outline config={env.config} blocks={doc().blocks} session={session} frame={() => frame} menu={blockMenu} />
                  </Show>
                )}
              </Match>
            </Switch>
          </Tabs>
        </Panel>

        <div class="cms-canvas">
          <Show when={isFragment()}>
            <FragmentBanner name={title()} pages={usedOn()} onDone={within ? () => void leaveFor(`${env.basePath}/pages/${encodeURIComponent(within.page)}`) : undefined} />
          </Show>
          <div class="cms-canvas-notes">
            <Show when={state.message}>
              <Callout tone="warning" role="alert">
                {state.message}
              </Callout>
            </Show>
            <Show when={state.conflict}>
              <Callout tone="warning" title="Someone else saved this page" role="alert">
                <p>It was saved somewhere else after you opened it, so your changes here can't be saved over it. Reload to see the latest version; your unsaved changes here are lost.</p>
                <Button variant="secondary" onClick={() => void session.load()}>
                  Reload
                </Button>
              </Callout>
            </Show>
            <Show when={state.issues.length > 0 && !state.conflict}>
              <Callout tone="danger" title="This can't be saved yet">
                <ul class="cms-issues" aria-label="Problems">
                  <For each={state.issues}>
                    {(issue) => {
                      const said = () => describeIssue(env.config, state.doc?.type ?? "", issue, blockType);
                      return (
                        <li>
                          <Show
                            when={said().block}
                            fallback={
                              <Show when={said().where} fallback={issue.message}>
                                <button type="button" class="cms-issue-link" onClick={() => goToField(issue.path)}>
                                  {said().where}: {issue.message}
                                </button>
                              </Show>
                            }
                          >
                            {(block) => (
                              <button type="button" class="cms-issue-link" onClick={() => session.select(block())}>
                                {said().where}: {issue.message}
                              </button>
                            )}
                          </Show>
                        </li>
                      );
                    }}
                  </For>
                </ul>
              </Callout>
            </Show>
          </div>
          <Canvas session={session} previewUrl={env.previewUrl} breakpoints={breakpoints()} scheme={scheme()} onFrame={(element) => (frame = element)} onStage={(element) => (stage = element)} onScale={setCanvasScale}>
            <Show when={state.selected && visible()}>
              <div class="cms-block-toolbar" role="toolbar" aria-label="Block actions" style={toolbarStyle()} ref={toolbar}>
                <IconButton size="sm" icon={CornerLeftUp} label="Select parent" disabled={!session.locate(state.selected!)?.parent} onClick={() => session.selectParent()} />
                <IconButton size="sm" icon={ArrowUp} label="Move up" disabled={!session.canMove(-1)} onClick={() => session.moveBy(-1)} />
                <IconButton size="sm" icon={ArrowDown} label="Move down" disabled={!session.canMove(1)} onClick={() => session.moveBy(1)} />
                <IconButton size="sm" icon={CopyPlus} label="Duplicate" shortcut="⌘D" onClick={() => session.duplicate()} />
                <IconButton size="sm" icon={Trash2} label="Delete" shortcut="⌫" onClick={() => session.remove()} />
                <Menu label="More block actions" placement="bottom-end" items={blockMenu()} trigger={(trigger) => <IconButton size="sm" icon={Ellipsis} label="More" {...trigger} />} />
              </div>
            </Show>
          </Canvas>
          <nav class="cms-selection-path" aria-label="Selection">
            <button type="button" class="cms-path-step" aria-current={state.selected ? undefined : "true"} onClick={() => session.select(null)}>
              {isFragment() ? "Fragment" : "Page"}
            </button>
            <For each={state.selected ? session.pathTo(state.selected) : []}>
              {(block) => (
                <>
                  <span class="cms-crumb-sep" aria-hidden="true">
                    ›
                  </span>
                  <button type="button" class="cms-path-step" aria-current={block.id === state.selected ? "true" : undefined} onClick={() => session.select(block.id)}>
                    {labelOf(block)}
                  </button>
                </>
              )}
            </For>
          </nav>
          <MenuAt at={menuAt()} label="Block actions" items={blockMenu()} onClose={() => setMenuAt(null)} />
        </div>

        <Panel side="right" label="Properties" size={layout.right} collapsed={layout.rightCollapsed} onResize={(right) => changeLayout({ right })} onCollapse={() => changeLayout({ rightCollapsed: true })}>
          <Tabs
            label="Inspector"
            fill
            value={rightTab()}
            onChange={setRightTab}
            tabs={[
              { value: "content", label: "Content", badge: blockIssues().length > 0 ? String(blockIssues().length) : undefined },
              { value: "style", label: "Style" },
              { value: "page", label: isFragment() ? "Fragment" : "Page", badge: pageIssues().length > 0 ? String(pageIssues().length) : undefined },
            ]}
          >
            <Switch>
              <Match when={state.status !== "ready"}>
                <div class="cms-pad">
                  <Skeleton lines={4} />
                </div>
              </Match>
              <Match when={rightTab() === "page"}>
                <div class="cms-inspector-fields">
                  <PropsPanel
                    context={pageContext}
                    fields={pageFields()}
                    values={state.doc?.fields ?? {}}
                    onChange={(path, value) => session.dispatch({ type: "setField", path, value })}
                  />
                </div>
                <Show when={isFragment()}>
                  <FragmentParams session={session} config={env.config} />
                </Show>
                <For each={isFragment() ? [] : extensions().panels}>
                  {(panel) => (
                    <Section title={panel.title}>
                      <Loading fallback={<Skeleton lines={2} />}>
                        <panel.component {...editorContext} />
                      </Loading>
                    </Section>
                  )}
                </For>
              </Match>
              <Match when={selectedInstance()}>
                {(instance) => (
                  <Show
                    when={rightTab() === "content"}
                    fallback={<EmptyState size="sm" icon={Component} title="Styled inside the fragment" description="An instance has no look of its own. Edit the fragment to change how it looks everywhere." />}
                  >
                    <InstancePanel session={session} block={instance()} context={blockContext} onEdit={isFragment() ? undefined : () => editInPlace(instance())} onOpen={() => openFragment(instance())} />
                  </Show>
                )}
              </Match>
              <Match when={session.selectedBlock()}>
                {(block) => (
                  <Show when={env.config.components.get(block().type)}>
                    {(def) => (
                      <Show
                        when={rightTab() === "content"}
                        fallback={
                          <StylePanel
                            config={env.config}
                            block={block()}
                            breakpoint={state.breakpoint}
                            breakpoints={breakpoints()}
                            onBreakpoint={(breakpoint) => session.setBreakpoint(breakpoint)}
                            rules={env.config.stylesFor({ user: env.user() ?? null, type: state.doc?.type ?? "", component: block().type })}
                            bridge={bridge()}
                            viewKey={`${state.viewport.width}x${state.viewport.height}/${scheme()}`}
                            onChange={(condition, values) => session.dispatch({ type: "setStyles", block: block().id, condition, values })}
                            onVariant={(variant) => session.dispatch({ type: "setAttr", block: block().id, name: "variant", value: variant })}
                            actions={{ copy: () => session.copyStyles(), paste: () => session.pasteStyles(), canPaste: state.styleClipboard, clear: () => session.clearStylesAt(state.breakpoint) }}
                          />
                        }
                      >
                        <div class="cms-inspector-fields">
                          <h2 class="cms-inspector-title">{componentLabel(env.config, block().type)}</h2>
                          <Show when={Object.keys(def().props).length === 0}>
                            <p class="cms-muted">This block has nothing to fill in. Its look is on the Style tab.</p>
                          </Show>
                          <PropsPanel
                            context={blockContext}
                            fields={def().props}
                            values={block().props}
                            onChange={(path, value) => session.dispatch({ type: "setProp", block: block().id, path, value })}
                            params={isFragment() ? paramsOf(block()) : undefined}
                            extra={{
                              group: "HTML",
                              content: () => <AnchorField block={block()} blocks={state.doc?.blocks ?? []} onChange={(value) => session.dispatch({ type: "setAttr", block: block().id, name: "anchor", value })} />,
                            }}
                          />
                        </div>
                      </Show>
                    )}
                  </Show>
                )}
              </Match>
              <Match when={true}>
                <EmptyState size="sm" icon={MousePointerClick} title="Nothing selected" description="Click a block on the canvas or in the outline to edit it." />
              </Match>
            </Switch>
          </Tabs>
        </Panel>
      </div>
    </div>
  );
}
