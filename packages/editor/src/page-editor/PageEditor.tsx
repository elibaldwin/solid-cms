import { FRAGMENT, FRAGMENT_TYPE, fragmentIdOf, regionOfFragment, regionsOf, schemeAttribute, type Block, type RegionDef, type ViewportPreset } from "@cms/core";
import type { RichEditor } from "@cms/richtext";
import type { PreviewBridge } from "@cms/solid";
import { Button, Callout, EmptyState, IconButton, Menu, MenuAt, Panel, Skeleton, Tabs, fullText, tokenPx, useToast } from "@cms/ui";
import { canReview, hasChanges } from "../content/draft";
import { Ellipsis, ExternalLink, FileDiff, Info, PanelLeft, PanelRight, Redo2, Undo2 } from "@cms/ui/icons";
import { For, Loading, Match, Show, Switch, createEffect, createMemo, createSignal, createStore, onSettled, snapshot, untrack } from "solid-js";
import type { PageSummary } from "../api";
import { DiscardDialog, UnpublishDialog } from "../content/ConfirmDialog";
import { DeletePageDialog, DuplicateDialog, copyFields } from "../content/PageDialogs";
import { PublishDialog } from "../content/PublishDialog";
import { ScheduleDialog } from "../content/ScheduleDialog";
import { EntryStatus, saveLabel } from "../content/Status";
import { extensionsOf, type EditorContext } from "../extensions";
import { focusField } from "../fields/focus";
import { Brand } from "../shell/AppShell";
import { CommandPalette, ShortcutsDialog } from "../shell/CommandPalette";
import { useEnv } from "../shell/env";
import { actionOf, editorKeys, isTyping, keysOf, type KeyPress } from "../shell/keys";
import { regionUrl, rememberPage } from "../shell/regions";
import { componentLabel, describeIssue, fieldProblem, slotLabel } from "../shell/labels";
import { BlockToolbar } from "./BlockToolbar";
import { Canvas } from "./Canvas";
import { aboutUrl, blockMenu, pageCommands, pageMenu, type PageActions } from "./commands";
import { CreateFragmentDialog, FragmentBanner } from "./FragmentPanel";
import { FragmentPreview } from "./FragmentPreview";
import { InsertPanel } from "./InsertPanel";
import { loneSlot } from "./slots";
import { Inspector, type InspectorTab } from "./Inspector";
import { Outline, RegionRow } from "./Outline";
import { createPreviewFrame } from "./preview";
import { RegionInspector } from "./RegionInspector";
import { createSession } from "./session";
import { breakpointsPx, presetsOf, readView, writeView, type Preset, type Scheme } from "./viewport";
import { DeviceControls, SchemeControl } from "./ViewportControls";
import { listHref } from "../content/view";
import { DiffView } from "../diff/lazy";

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

/**
 * The visual editor for one page: outline and palette, live preview, and the inspector, around one editing session.
 * A fragment is edited the same way, by itself or, with `within`, in place: the page it was opened from stays on
 * the canvas, and the session is the fragment's, shown through one instance of it. A layout region is edited in place
 * over its page's editor, which stays as it was underneath; `onDone` closes it (PREVIEW-2).
 */
export function PageEditor(props: {
  id: string;
  within?: { page: string; instance: string } | undefined;
  onDone?: (() => void) | undefined;
  /** Kept out of sight while another screen is in front (KEEP-1): it gives up the keys, the leave guard and the unload warning. */
  away?: boolean;
  /** Lets the kept editor go: its entry is deleted. */
  onGone?: (() => void) | undefined;
}) {
  const env = useEnv();
  // Which entry this is, and where it was opened from, is fixed for the editor's life: a different one is a different editor.
  const within = untrack(() => props.within);
  const onDone = untrack(() => props.onDone);
  // The layout region this fragment holds, if it holds one.
  const region = regionOfFragment(env.config, untrack(() => props.id));
  // A region opened in place, over this page's editor.
  const [openRegion, setOpenRegion] = createSignal<RegionDef | null>(null);
  const covered = () => openRegion() !== null;
  // The same fact for the listeners on the window and the preview, which are not reactive scopes.
  let regionOpen = false;
  // Whether this editor is the screen in front (KEEP-1), for the same listeners.
  let inFrontNow = true;
  // The view starts from the editor's URL when it carries one (a shared link), otherwise at the first preset, fitted.
  const linked = readView(location.search);
  const saved = () => (Array.isArray(env.preference("viewports")) ? (env.preference("viewports") as ViewportPreset[]) : []);
  const presets = createMemo(() => presetsOf(env.config, saved()));
  const first = presetsOf(env.config)[0];
  const toast = useToast();
  const view = {
    viewport: linked.viewport ?? { width: first?.width ?? 1440, height: first?.height ?? null },
    zoom: linked.zoom ?? "fit",
    scheme: linked.scheme ?? "system",
    breakpoints: breakpointsPx(env.config),
  } as const;
  const session = createSession(() => ({ id: props.id, config: env.config, api: env.api }), {
    ...view,
    // A deleted block is one Undo away: the toast offers it (UNDO-4).
    onRemove: (undo) =>
      toast?.show({
        title: "Block deleted",
        action: { label: "Undo", name: "Undo the deletion", onSelect: () => void (undo() || toast.show({ title: "Couldn't undo", description: "You've made other changes since. Undo those first with the undo button in the top bar.", tone: "warning" })) },
      }),
  });
  const state = session.state;
  // Each component region, an editing session of its own beside the page's: its draft, history and Publish (REGION-3).
  const regionSessions = new Map([...env.config.regions.values()].filter((each) => each.component !== undefined).map((each) => [each.name, createSession(() => ({ id: each.fragment, config: env.config, api: env.api }), view)] as const));
  const sessions = () => [session, ...regionSessions.values()];
  // The component region selected on the page, if one is: what the inspector, the keys and undo are about.
  const [selectedRegion, setSelectedRegion] = createSignal<RegionDef | null>(null);
  // The same fact for the listeners on the window and the preview, which are not reactive scopes.
  let regionSelected: string | null = null;
  const active = () => (selectedRegion() ? (regionSessions.get(selectedRegion()!.name) ?? session) : session);
  const activeNow = () => (regionSelected ? (regionSessions.get(regionSelected) ?? session) : session);
  /** The preview as a region's session sees it: it reaches the preview only while its region is selected. */
  const regionBridge = (name: string, ready: PreviewBridge): PreviewBridge => ({
    ...ready,
    load: (...args) => (regionSelected === name ? ready.load(...args) : Promise.resolve()),
    apply: (op) => void (regionSelected === name && ready.apply(op)),
    setResolved: (...args) => void (regionSelected === name && ready.setResolved(...args)),
    select: (block) => void (regionSelected === name && ready.select(block)),
    endRich: () => void (regionSelected === name && ready.endRich()),
  });
  /** Whether a region has changes that aren't published: its session's word once it has loaded, the page's until then. */
  const regionUnpublished = (name: string) => {
    const own = regionSessions.get(name);
    return own && own.state.status === "ready" ? own.state.draft : (state.unpublishedRegions ?? []).includes(name);
  };
  const breakpoints = () => breakpointsPx(env.config);
  const [systemDark, setSystemDark] = createSignal(window.matchMedia("(prefers-color-scheme: dark)").matches);
  // "System" follows the operating system, not the editor's theme, so it is resolved here rather than inherited.
  // SMALL-14: a site that declares no dark scheme is previewed light, with no control for it.
  const schemes = Boolean(schemeAttribute(env.config));
  const scheme = () => (!schemes ? "light" : state.scheme === "system" ? (systemDark() ? "dark" : "light") : state.scheme);
  const chooseScheme = (next: Scheme) => {
    session.setScheme(next);
    env.setPreference("previewScheme", next);
  };
  let stage: HTMLDivElement | undefined;
  const [leftTab, setLeftTab] = createSignal<"outline" | "insert">("outline");
  const [rightTab, setRightTab] = createSignal<InspectorTab>("page");
  const [menuAt, setMenuAt] = createSignal<{ x: number; y: number } | null>(null);
  // Rich text that is being edited in place on the canvas. Its toolbar is the one in the Content tab.
  // A page field's is the page's: its block is null.
  const [canvasRich, setCanvasRich] = createSignal<{ block: string | null; prop: string; editor: RichEditor } | null>(null);
  // The same fact for the document's own event listener, which is not a reactive scope.
  let richOnCanvas: { end: () => void } | undefined;
  const [canvasScale, setCanvasScale] = createSignal(1);
  const [layout, setLayout] = createStore<Layout>(storedLayout());
  // SMALL-15: in a narrow window both panels start closed and each opens over the preview. Widths set for a wide
  // window are kept.
  const NARROW = `(width < ${tokenPx("--cms-editor-narrow", 900)}px)`;
  const [narrow, setNarrow] = createSignal(window.matchMedia(NARROW).matches);
  const [over, setOver] = createSignal<"left" | "right" | null>(null);
  const closed = (side: "left" | "right") => (narrow() ? over() !== side : side === "left" ? layout.leftCollapsed : layout.rightCollapsed);
  const togglePanel = (side: "left" | "right") => {
    if (narrow()) setOver((open) => (open === side ? null : side));
    else changeLayout(side === "left" ? { leftCollapsed: !layout.leftCollapsed } : { rightCollapsed: !layout.rightCollapsed });
  };
  const closePanel = (side: "left" | "right") => {
    if (narrow()) setOver(null);
    else changeLayout(side === "left" ? { leftCollapsed: true } : { rightCollapsed: true });
  };
  const changeLayout = (change: Partial<Layout>) => {
    setLayout((draft) => {
      Object.assign(draft, change);
    });
    localStorage.setItem(LAYOUT_KEY, JSON.stringify({ ...snapshot(layout), ...change }));
  };

  const preview = createPreviewFrame({
    src: env.previewUrl,
    config: env.config,
    theme: env.theme,
    scale: canvasScale,
    scheme,
    async onReady(ready) {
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
      if (session.state.doc?.type === FRAGMENT_TYPE && !region) void env.api.fragmentPages(untrack(() => props.id)).then(setUsedOn);
      if (session.state.doc && session.state.doc.type !== FRAGMENT_TYPE) rememberPage(untrack(() => props.id));
      // A link can ask for a region to be selected on arrival (REGION-4).
      const asked = new URLSearchParams(location.search).get("region");
      if (asked) {
        const search = new URLSearchParams(location.search);
        search.delete("region");
        env.router.replace(`${location.pathname}${search.size > 0 ? `?${search}` : ""}`);
        void selectRegion(asked);
      }
      return ready.on((event) => {
      // A region open over this editor has the attention: this preview is hidden under it.
      if (regionOpen) return;
      if (event.type === "region") return void selectRegion(event.name);
      if (event.type === "page") return leaveRegion(event.block);
      // A selected region's events are its session's.
      const target = activeNow();
      if (event.type === "select") target.select(regionSelected ? (event.block ?? regionSelected) : event.block);
      if (event.type === "key") blockKey(event);
      if (event.type === "inlineEnd") target.breakHistory();
      if (event.type === "rich") {
        setCanvasRich(event.editor ? { block: event.block, prop: event.prop, editor: event.editor } : null);
        richOnCanvas = event.editor ? { end: () => ready.endRich() } : undefined;
        if (event.editor && !regionSelected) setRightTab(event.block === null ? "page" : "content");
      }
      // The value was made in the preview's window. A copy made here is this window's own plain objects, which is what a server function accepts.
      if (event.type === "inline") {
        const value = JSON.parse(JSON.stringify(event.value)) as unknown;
        target.dispatch(event.block === null ? { type: "setField", path: [...event.path], value } : { type: "setProp", block: event.block, path: [...event.path], value }, true);
      }
      // A field that can't be typed into, clicked on the canvas: the panel shows it (INLINE-4).
      if (event.type === "field") {
        if (event.block !== null && !regionSelected) target.select(event.block);
        if (!regionSelected) setRightTab(event.block === null ? "page" : "content");
        const path = event.path.join(".");
        requestAnimationFrame(() => requestAnimationFrame(() => focusField(path)));
      }
      // A component region is one block: nothing in it is moved, or has a block menu.
      if (regionSelected) return;
      if (event.type === "drop") session.drop({ type: blockType(event.block), id: event.block }, event.target);
      if (event.type === "context") {
        session.select(event.block);
        const frame = preview.element();
        const box = frame?.getBoundingClientRect();
        const zoom = frame && box && frame.offsetWidth > 0 ? box.width / frame.offsetWidth : 1;
        setMenuAt({ x: (box?.left ?? 0) + event.x * zoom, y: (box?.top ?? 0) + event.y * zoom });
      }
      });
    },
  });
  const bridge = preview.bridge;

  onSettled(() => {
    const stop: (() => void)[] = [];
    // While a region is open over this editor, the keys are its editor's.
    const onKey = editorKeys({
      palette: () => {
        if (!regionOpen) void openPalette();
      },
      help: () => {
        if (!regionOpen) setShortcuts(true);
      },
      other: (key) => !regionOpen && blockKey(key),
    });
    const onKeyInFront = (event: KeyboardEvent) => {
      if (inFrontNow) onKey(event);
    };
    window.addEventListener("keydown", onKeyInFront);
    stop.push(() => window.removeEventListener("keydown", onKeyInFront));
    // Editing text on the canvas ends when attention goes anywhere but its toolbar and that toolbar's dialogs.
    const leaveRich = (event: PointerEvent) => {
      if (richOnCanvas && inFrontNow && !(event.target as Element | null)?.closest?.("[data-cms-rich-ui]")) richOnCanvas.end();
    };
    document.addEventListener("pointerdown", leaveRich, true);
    stop.push(() => document.removeEventListener("pointerdown", leaveRich, true));
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => setSystemDark(system.matches);
    system.addEventListener("change", onSystem);
    stop.push(() => system.removeEventListener("change", onSystem));
    const width = window.matchMedia(NARROW);
    const onWidth = () => {
      setNarrow(width.matches);
      setOver(null);
    };
    width.addEventListener("change", onWidth);
    stop.push(() => width.removeEventListener("change", onWidth));
    const closeOver = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !(event.target as Element | null)?.closest?.(".cms-panel-over")) return;
      event.preventDefault();
      event.stopPropagation();
      setOver(null);
    };
    window.addEventListener("keydown", closeOver, true);
    stop.push(() => window.removeEventListener("keydown", closeOver, true));
    return () => {
      for (const dispose of stop) dispose();
    };
  });

  // The user's last choice of preview scheme applies unless the link they opened asks for one.
  createEffect(
    () => env.preference("previewScheme"),
    (stored) => {
      if (!linked.scheme && (stored === "light" || stored === "dark" || stored === "system")) session.setScheme(stored);
    },
  );
  // The view is kept in the URL, so a copied link opens on the same size, zoom and scheme.
  createEffect(
    () => (props.away ? undefined : writeView(location.search, { viewport: { width: state.viewport.width, height: state.viewport.height }, zoom: state.zoom, scheme: state.scheme })),
    (search) => {
      if (search !== undefined) env.router.replace(`${location.pathname}${search}`);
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
    await Promise.all(sessions().map((each) => each.settle()));
    if (!sessions().some((each) => each.unsaved())) return true;
    toast?.show({ title: "You have unsaved changes", description: state.conflict ? "Someone else saved this page while you were editing. Copy anything you want to keep, then reload." : "Fix or undo the problems shown on the page before leaving.", tone: "warning" });
    return false;
  };
  const onUnload = (event: BeforeUnloadEvent) => {
    if (!sessions().some((each) => each.unsaved())) return;
    event.preventDefault();
    event.returnValue = "";
  };
  // Only the screen in front guards the way out. Back in front after being away, it makes sure it isn't stale (KEEP-2).
  let wasAway = false;
  createEffect(
    () => !props.away,
    (inFront) => {
      inFrontNow = inFront;
      if (!inFront) {
        wasAway = true;
        return;
      }
      if (wasAway) {
        wasAway = false;
        queueMicrotask(() => void checkWhileAway());
      }
      const unguard = env.router.beforeLeave(leaveGuard);
      window.addEventListener("beforeunload", onUnload);
      return () => {
        unguard();
        window.removeEventListener("beforeunload", onUnload);
      };
    },
  );
  const checkWhileAway = async () => {
    const stamp = await env.api.entryStamp(props.id).catch(() => undefined);
    const noun = isFragment() ? "fragment" : "page";
    const named = title() || "Untitled";
    if (stamp === undefined) return;
    if (stamp === null) {
      props.onGone?.();
      env.router.navigate(isFragment() ? `${env.basePath}/content/${FRAGMENT_TYPE}` : env.basePath, { force: true, replace: true });
      toast?.show({ title: `“${named}” was deleted.` });
      return;
    }
    const known = session.stamp();
    if (stamp.revision === known.revision && stamp.published === known.published && stamp.draft === known.draft) return;
    await session.load();
    toast?.show({ title: `This ${noun} changed while you were away, so it was loaded again.` });
  };
  const leaveFor = (url: string) => env.router.navigate(url);
  /** Leaves a region opened in place, once its edits are saved: the page's editor is back as it was. */
  const done = async () => {
    if (onDone && (await leaveGuard())) onDone();
  };
  /** A key for the blocks. Escape, with nothing selected and nothing being typed in, also closes a region opened in place. */
  const blockKey = (key: KeyPress): boolean => {
    if (regionSelected) {
      const own = regionSessions.get(regionSelected)!;
      const action = actionOf(key);
      if (action === "undo") own.undo();
      else if (action === "redo") own.redo();
      else if (action === "deselect" && !isTyping(document.activeElement)) leaveRegion();
      else return false;
      return true;
    }
    if (onDone && actionOf(key) === "deselect" && !state.selected && !isTyping(document.activeElement)) {
      void done();
      return true;
    }
    return session.key(key);
  };
  /**
   * Opens a region's fragment in place (PREVIEW-2): the page's pending save goes first, then the region's editor opens
   * over this one, which stays mounted with its selection, scroll and history. From a fragment, there is no page here
   * to open it in, so it opens inside one.
   */
  const editRegion = async (name: string) => {
    const chosen = env.config.regions.get(name);
    if (!chosen) return;
    if (isFragment()) {
      const url = await regionUrl(env, chosen, { home: true });
      if (url) void leaveFor(url);
      return;
    }
    await session.settle();
    regionOpen = true;
    setOpenRegion(chosen);
  };
  /**
   * Selects a component region on the page (REGION-3): the preview narrows to it, with the page around it as it was,
   * and the inspector, the keys and undo are the region's. A region composed from blocks opens in place instead.
   */
  const selectRegion = async (name: string) => {
    const chosen = env.config.regions.get(name);
    if (!chosen) return;
    if (!chosen.component || isFragment()) return editRegion(name);
    const ready = bridge();
    const own = regionSessions.get(name);
    if (!ready || !own || regionSelected === name) return;
    if (regionSelected) leaveRegion();
    else pageSelection = state.selected;
    ready.endRich();
    setCanvasRich(null);
    session.select(null);
    setLeftTab("outline");
    regionSelected = name;
    ready.setScope({ instance: chosen.fragment, fragment: chosen.fragment });
    setSelectedRegion(chosen);
    const scoped = regionBridge(name, ready);
    if (own.state.status === "ready" && own.state.doc) await scoped.load(own.state.doc, own.state.resolved, own.state.fragments);
    else await own.load(scoped);
    if (regionSelected === name) own.select(chosen.name);
  };
  // The page's selection when a region was selected, given back when the page is.
  let pageSelection: string | null = null;
  /** Back to the page from a selected region: at the block of the page clicked, else as it was. The region's own save goes on. */
  const leaveRegion = (block: string | null = null) => {
    if (!regionSelected) return;
    bridge()?.endRich();
    setCanvasRich(null);
    regionSelected = null;
    setSelectedRegion(null);
    bridge()?.setScope(null);
    session.select(block ?? pageSelection);
  };
  const publishRegion = (chosen: RegionDef) =>
    void regionSessions
      .get(chosen.name)
      ?.publish()
      .then((ok) => ok && toast?.show({ title: `${chosen.label} published`, description: "It's now live on every page.", tone: "success" }));
  // What was published in the region shows on the page again.
  const closeRegion = () => {
    regionOpen = false;
    setOpenRegion(null);
    void session.refresh();
  };
  const drawnRegions = () => (state.doc && !isFragment() ? regionsOf(env.config, state.doc.type) : []);
  // The outline labels on the canvas say which regions have unpublished changes.
  createEffect(
    () => [bridge(), JSON.stringify(drawnRegions().filter((each) => regionUnpublished(each.name)).map((each) => each.name))] as const,
    ([ready, names]) => {
      ready?.setRegionNotes(Object.fromEntries((JSON.parse(names) as string[]).map((name) => [name, "unpublished"])));
    },
  );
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
  // The tab is opened inside the click, before the link exists, so the browser doesn't treat it as a pop-up.
  const viewDraft = async () => {
    // A page of the editor's own, in its theme, until the link is made: not a blank white tab (NAV-1).
    const tab = window.open(`${env.basePath}/opening`, "_blank");
    const link = await session.previewLink();
    // The draft opens in the scheme it was being previewed in.
    if (link) tab?.location.replace(state.scheme === "system" ? link : `${link}&scheme=${state.scheme}`);
    else tab?.close();
  };
  const savePreset = (name: string) => env.setPreference("viewports", [...saved(), { name, width: state.viewport.width, ...(state.viewport.height ? { height: state.viewport.height } : {}) }]);
  const removePreset = (preset: Preset) => env.setPreference("viewports", saved().filter((candidate) => candidate.name !== preset.name));
  // The Insert panel's groups this person folded or opened (INSERT-4), kept with their preferences.
  const insertFolded = () => {
    const kept = env.preference("insertFolded");
    return typeof kept === "object" && kept !== null ? (kept as Record<string, boolean>) : {};
  };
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
  const targetLabel = () => {
    if (state.target && loneSlot(env.config, blockType(state.target.parent)) === state.target.slot) return `inside ${blockLabel(state.target.parent)}`;
    if (state.target) return `into ${blockLabel(state.target.parent)} ${slotLabel(state.target.slot).toLowerCase()}`;
    return state.selected ? `after ${blockLabel(state.selected)}` : "at the end of the page";
  };
  /** From a problem with one of the page's own fields: to the Page tab, at that field. */
  const goToField = (path: string) => {
    setRightTab("page");
    requestAnimationFrame(() => focusField(path));
  };
  const [deleting, setDeleting] = createSignal(false);
  const [discarding, setDiscarding] = createSignal(false);
  const [unpublishing, setUnpublishing] = createSignal(false);
  const noun = () => (region ? "region" : isFragment() ? "fragment" : "page");
  /** UNDO-1, UNDO-2: asked first; then a toast whose Undo brings the draft back, and the schedule that went with it. */
  const discard = async () => {
    setDiscarding(false);
    const discarded = await session.discard();
    if (!discarded) return;
    toast?.show({
      title: "Draft discarded",
      description: `Reverted to the last published version.${discarded.schedules.length > 0 ? " Its scheduled publish was cancelled." : ""}`,
      duration: 10_000,
      action: {
        label: "Undo",
        name: "Undo the discard",
        onSelect: () =>
          void session.undoDiscard(discarded).then((ok) => toast?.show(ok ? { title: "Draft restored", tone: "success" } : { title: "Couldn't restore the draft", description: "You can still find it in the history as “Discarded draft”.", tone: "danger" })),
      },
    });
  };
  const unpublish = async () => {
    setUnpublishing(false);
    if (await session.unpublish()) toast?.show({ title: "Unpublished", description: `Visitors no longer see this ${noun()}.`, tone: "success" });
  };
  const [asking, setAsking] = createSignal(false);
  const opened = (id: string) => env.router.navigate(isFragment() ? fragmentUrl(id) : `${env.basePath}/pages/${encodeURIComponent(id)}`);
  const duplicate = async () => {
    if (Object.keys(copyFields(env.config.types.get(state.doc?.type ?? "")?.fields)).length > 0) return setAsking(true);
    const made = await env.api.duplicateEntry(props.id);
    if (made.ok) opened(made.id);
    else toast?.show({ title: "Not copied", description: made.issues.map((issue) => issue.message).join("; "), tone: "danger" });
  };
  // What the draft changes (DIFF-1), read once it is saved; reached from the Publish dialog, with Publish in it (DIFF-7).
  const [diffing, setDiffing] = createSignal<{ review: boolean; region?: RegionDef } | null>(null);
  const seeChanges = (review: boolean) => void session.save().then(() => setDiffing({ review }));
  // CONFIRM-1: every Publish asks first, the page's and a region's, in one dialog.
  const [publishing, setPublishing] = createSignal<{ region?: RegionDef } | null>(null);
  const publishNow = () =>
    void (hasChanges(session.state) ? session.publish() : Promise.resolve(false)).then((ok) => ok && toast?.show({ title: "Published", description: "Visitors see this version now.", tone: "success" }));
  const publishChosen = (chosen?: RegionDef) => (chosen ? publishRegion(chosen) : publishNow());
  const askToPublish = (chosen?: RegionDef) => {
    const target = chosen ? regionSessions.get(chosen.name) : session;
    if (!target || !hasChanges(target.state)) return;
    void target.save().then(() => setPublishing(chosen ? { region: chosen } : {}));
  };
  const actions: PageActions = {
    session,
    id: untrack(() => props.id),
    basePath: env.basePath,
    isFragment,
    isRegion: region !== undefined,
    hasFragments: env.config.types.has(FRAGMENT_TYPE),
    regions: () => (isFragment() ? [...env.config.regions.values()].filter((each) => each !== region) : drawnRegions()),
    editRegion: (name) => void selectRegion(name),
    label: (name) => componentLabel(env.config, name),
    pages,
    presets,
    extensions,
    context: editorContext,
    publish: () => askToPublish(),
    viewDraft: () => void viewDraft(),
    duplicate: () => void duplicate(),
    leaveFor: (url) => void leaveFor(url),
    editInPlace,
    openFragment,
    chooseScheme,
    schemes,
    show: {
      palette: () => void openPalette(),
      shortcuts: () => setShortcuts(true),
      naming: () => setNaming(true),
      scheduling: () => setScheduling(true),
      deleting: () => setDeleting(true),
      discarding: () => setDiscarding(true),
      unpublishing: () => setUnpublishing(true),
      changes: () => seeChanges(false),
      leftTab: (tab) => {
        setLeftTab(tab);
        if (narrow()) setOver("left");
      },
      rightTab: (tab) => {
        setRightTab(tab);
        if (narrow()) setOver("right");
      },
    },
  };

  return (
    <>
      <div class="cms-editor" data-covered={covered() ? "" : undefined}>
        <header class="cms-topbar">
          <div class="cms-topbar-start">
            <IconButton icon={PanelLeft} label={closed("left") ? "Show structure" : "Hide structure"} pressed={!closed("left")} onClick={() => togglePanel("left")} />
            <nav class="cms-crumbs" aria-label="Breadcrumb">
              <a class="cms-crumb-home" {...env.router.link(listHref(env.basePath, isFragment() ? FRAGMENT_TYPE : undefined))}>
                <Brand />
                <span class="cms-sr-only">{isFragment() ? "Fragments" : "Pages"}</span>
              </a>
              <span class="cms-crumb-sep" aria-hidden="true">
                ›
              </span>
              <h1 class="cms-crumb-current" ref={fullText()}>
                {title() || "Untitled"}
              </h1>
            </nav>
            <EntryStatus published={state.published} draft={state.draft} scheduled={state.schedules[0]} onSchedule={() => setScheduling(true)} onChanges={() => seeChanges(false)} />
            <span class="cms-save-state" role="status" data-state={state.conflict ? "conflict" : state.save}>
              {saveLabel(state.save, state.conflict)}
            </span>
          </div>
          <div class="cms-topbar-end">
            <IconButton icon={Undo2} label="Undo" shortcut={keysOf("undo")} disabled={active().state.undoable === 0} onClick={() => active().undo()} />
            <IconButton icon={Redo2} label="Redo" shortcut={keysOf("redo")} disabled={active().state.redoable === 0} onClick={() => active().redo()} />
            <span class="cms-topbar-divider" aria-hidden="true" />
            <Show when={!state.conflict && (state.save === "dirty" || state.save === "failed")}>
              <Button variant="ghost" onClick={() => void session.save()}>
                Save draft
              </Button>
            </Show>
            <Button variant="ghost" icon={Info} disabled={!state.doc} onClick={() => actions.leaveFor(aboutUrl(actions))}>
              {isFragment() ? "About this fragment" : "About this page"}
            </Button>
            <Show when={!isFragment()}>
              <Button variant="ghost" icon={ExternalLink} disabled={state.status !== "ready"} onClick={() => void viewDraft()}>
                View draft
              </Button>
            </Show>
            <Menu label="Page actions" placement="bottom-end" items={pageMenu(actions)} trigger={(trigger) => <IconButton icon={Ellipsis} label="More actions" {...trigger} />} />
            <DuplicateDialog page={asking() ? { id: props.id, type: state.doc?.type ?? "", title: title() } : null} noun={isFragment() ? "fragment" : "page"} onClose={() => setAsking(false)} onMade={opened} />
            <DeletePageDialog
              page={deleting() ? { id: props.id, title: title() } : null}
              noun={isFragment() ? "fragment" : "page"}
              onClose={() => setDeleting(false)}
              onDeleted={() => {
                props.onGone?.();
                env.router.navigate(isFragment() ? `${env.basePath}/content/${FRAGMENT_TYPE}` : env.basePath, { force: true });
              }}
            />
            <ScheduleDialog open={scheduling()} entry={props.id} title={title() || "Untitled"} onClose={() => setScheduling(false)} onChanged={() => void session.refreshSchedules()} />
            <DiscardDialog open={discarding()} entry={props.id} noun={noun()} publishedAt={state.publishedAt} onConfirm={() => void discard()} onClose={() => setDiscarding(false)} />
            <UnpublishDialog open={unpublishing()} entry={props.id} noun={noun()} title={`Unpublish “${title() || "Untitled"}”?`} onConfirm={() => void unpublish()} onClose={() => setUnpublishing(false)}>
              <p>Visitors will stop seeing this {noun()} right away. It isn't deleted. It stays here as a draft, and its history is retained.</p>
            </UnpublishDialog>
            <Show when={diffing()}>
              {(asked) => (
                <Loading>
                  <DiffView
                    id={asked().region?.fragment ?? props.id}
                    width={state.viewport.width}
                    scheme={scheme()}
                    onClose={() => setDiffing(null)}
                    onPublish={
                      asked().review
                        ? () => {
                            setDiffing(null);
                            publishChosen(asked().region);
                          }
                        : undefined
                    }
                  />
                </Loading>
              )}
            </Show>
            <Show when={publishing()}>
              {(asked) => (
                <PublishDialog
                  open
                  entry={asked().region?.fragment ?? props.id}
                  title={asked().region?.label ?? title()}
                  noun={asked().region?.label.toLowerCase() ?? noun()}
                  published={(asked().region ? regionSessions.get(asked().region!.name)!.state : state).published}
                  path={asked().region || isFragment() ? undefined : (state.doc?.fields.path as string | undefined)}
                  onConfirm={() => {
                    const chosen = asked().region;
                    setPublishing(null);
                    publishChosen(chosen);
                  }}
                  onReview={() => {
                    const chosen = asked().region;
                    setPublishing(null);
                    setDiffing(chosen ? { review: true, region: chosen } : { review: true });
                  }}
                  onClose={() => setPublishing(null)}
                />
              )}
            </Show>
            <CommandPalette open={palette()} commands={() => pageCommands(actions)} onClose={() => setPalette(false)} />
            <ShortcutsDialog open={shortcuts()} onClose={() => setShortcuts(false)} />
            <CreateFragmentDialog
              open={naming()}
              count={state.also.length + 1}
              onClose={() => setNaming(false)}
              onCreate={createFragment}
            />
            <Show when={canReview(state)}>
              <Button variant="secondary" icon={FileDiff} disabled={state.status !== "ready"} onClick={() => seeChanges(false)}>
                Review changes
              </Button>
            </Show>
            <Button variant="primary" disabled={state.status !== "ready" || !hasChanges(state)} onClick={() => actions.publish()}>
              Publish
            </Button>
            <IconButton icon={PanelRight} label={closed("right") ? "Show properties" : "Hide properties"} pressed={!closed("right")} onClick={() => togglePanel("right")} />
          </div>
        </header>

        <div class="cms-workspace">
          <Panel side="left" label="Structure" size={layout.left} collapsed={closed("left")} class={narrow() && !closed("left") ? "cms-panel-over" : undefined} onResize={(left) => changeLayout({ left })} onCollapse={() => closePanel("left")}>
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
                  <InsertPanel config={env.config} session={session} frame={preview.element} target={targetLabel()} folded={insertFolded()} onFold={(group, folded) => env.setPreference("insertFolded", { ...insertFolded(), [group]: folded })} />
                </Match>
                <Match when={state.doc}>
                  {(doc) => (
                    <>
                      {/* The layout's regions, around the page's blocks and not among them: the first above, the rest below. */}
                      <For each={drawnRegions().slice(0, 1)}>{(each) => <RegionRow region={each} selected={selectedRegion()?.name === each.name} unpublished={regionUnpublished(each.name)} onEdit={() => void selectRegion(each.name)} />}</For>
                      <Show when={doc().blocks.length > 0} fallback={<EmptyState size="sm" title={isFragment() ? "This fragment is empty" : "This page is empty"} description="Add a block from the Insert tab to get started." />}>
                        <Outline config={env.config} blocks={doc().blocks} session={session} frame={preview.element} menu={() => blockMenu(actions)} />
                      </Show>
                      <For each={drawnRegions().slice(1)}>{(each) => <RegionRow region={each} selected={selectedRegion()?.name === each.name} unpublished={regionUnpublished(each.name)} onEdit={() => void selectRegion(each.name)} />}</For>
                    </>
                  )}
                </Match>
              </Switch>
            </Tabs>
          </Panel>

          <div class="cms-canvas">
            <Show when={isFragment()}>
              <FragmentBanner
                name={title()}
                pages={usedOn()}
                region={region}
                onDone={onDone ? () => void done() : within ? () => void leaveFor(`${env.basePath}/pages/${encodeURIComponent(within.page)}`) : undefined}
              />
            </Show>
            <div class="cms-canvas-notes">
              <Show when={state.message}>
                <Callout tone="warning" role="alert">
                  {state.message}
                </Callout>
              </Show>
              <Show when={state.conflict}>
                <Callout tone="warning" title="Someone else saved this page while you were editing" role="alert">
                  <p>Your changes can't be saved on top of theirs. Reloading shows their version and discards your unsaved changes, so copy anything you want to keep first.</p>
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
                                    {fieldProblem(said().where, issue.message)}
                                  </button>
                                </Show>
                              }
                            >
                              {(block) => (
                                <button type="button" class="cms-issue-link" onClick={() => session.select(block())}>
                                  {fieldProblem(said().where, issue.message)}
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
            <Canvas
              session={session}
              Frame={preview.Frame}
              breakpoints={breakpoints()}
              scheme={scheme()}
              devices={<DeviceControls session={session} presets={presets()} onSavePreset={savePreset} onRemovePreset={removePreset} />}
              tools={isFragment() && !within && !region ? <FragmentPreview session={session} fragment={props.id} bridge={bridge} /> : undefined}
              schemes={schemes ? <SchemeControl session={session} onScheme={chooseScheme} /> : undefined}
              onStage={(element) => (stage = element)}
              onBackground={() => {
                if (!selectedRegion()) session.select(null);
              }}
              onScale={setCanvasScale}
            >
              <BlockToolbar session={session} bridge={bridge} frame={preview.element} stage={() => stage} menu={() => blockMenu(actions)} />
            </Canvas>
            <nav class="cms-selection-path" aria-label="Selection">
              <button type="button" class="cms-path-step" aria-current={state.selected || selectedRegion() ? undefined : "true"} onClick={() => (selectedRegion() ? leaveRegion() : session.select(null))}>
                {isFragment() ? "Fragment" : "Page"}
              </button>
              <Show when={selectedRegion()}>
                {(chosen) => (
                  <>
                    <span class="cms-crumb-sep" aria-hidden="true">
                      ›
                    </span>
                    <button type="button" class="cms-path-step" aria-current="true">
                      {chosen().label}
                    </button>
                  </>
                )}
              </Show>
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
            <MenuAt at={menuAt()} label="Block actions" items={blockMenu(actions)} onClose={() => setMenuAt(null)} />
          </div>

          <Panel side="right" label="Properties" size={layout.right} collapsed={closed("right")} class={narrow() && !closed("right") ? "cms-panel-over" : undefined} onResize={(right) => changeLayout({ right })} onCollapse={() => closePanel("right")}>
            <Show
              when={selectedRegion()}
              keyed
              fallback={
                <Inspector
                  session={session}
                  tab={rightTab()}
                  onTab={setRightTab}
                  bridge={bridge}
                  scheme={scheme()}
                  canvasRich={canvasRich}
                  context={editorContext}
                  isFragment={isFragment()}
                  id={props.id}
                  onEditFragment={isFragment() ? undefined : editInPlace}
                  onOpenFragment={openFragment}
                />
              }
            >
              {(chosen) => <RegionInspector session={regionSessions.get(chosen.name)!} region={chosen} onPublish={() => askToPublish(chosen)} canvasRich={canvasRich} />}
            </Show>
          </Panel>
        </div>
      </div>
      <Show when={openRegion()} keyed>
        {(open) => (
          // The region's editor takes the focus, so its keys (Escape among them) are its own.
          <div
            class="cms-editor-over"
            tabindex="-1"
            ref={(element) => {
              requestAnimationFrame(() => element.focus());
            }}
          >
            <PageEditor id={open.fragment} within={{ page: props.id, instance: open.fragment }} onDone={closeRegion} away={props.away} />
          </div>
        )}
      </Show>
    </>
  );
}
