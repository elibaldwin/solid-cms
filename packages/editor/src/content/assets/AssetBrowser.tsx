import { ASSET_TYPE, listColumns } from "@cms/core";
import { Button, Callout, Checkbox, Dialog, EmptyState, Icon, IconButton, Input, Menu, SegmentedControl, Select, Skeleton, useToast } from "@cms/ui";
import { ChevronLeft, ChevronRight, Ellipsis, FileText, Folder, FolderPlus, Images, LayoutGrid, List, PanelLeftClose, PanelLeftOpen, Search, Upload } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createSignal, createStore, onSettled } from "solid-js";
import type { AssetQuery, AssetRow, EditorApi, SaveResult } from "../../api";
import { useEnv } from "../../shell/env";
import { ConfirmDialog } from "../ConfirmDialog";
import { AddFilter, FilterChips, type FilterContext } from "../FilterBar";
import { FolderNameDialog, FolderPickDialog } from "./FolderDialogs";
import { ASSETS_DRAG, FolderTree } from "./FolderTree";
import { assetFacts, assetName, formatBytes, thumbnail } from "./model";
import { SORTS, UNFILED, defaultPlace, folderName, isWithin, sortValue, trailOf, type AssetPlace } from "./place";

export interface AssetScope {
  under?: string;
  names?: string[];
  narrowedBy?: string;
}

/** Below this width the folders are a drawer, opened from a button, rather than a column beside the grid. */
const NARROW = 720;
const counted = (count: number, noun = "asset") => `${count} ${noun}${count === 1 ? "" : "s"}`;

/**
 * The asset library: folders as a tree beside the grid, a trail to where this is, its folders and then its assets, a
 * search that says where it looks, the filters the other lists have, and upload by button or by dropping files on it.
 * The library screen keeps the place in the address and manages folders; a picker keeps it here and chooses an asset.
 */
export function AssetBrowser(props: {
  api: EditorApi;
  /** Limits what is listed and what the file dialog offers: "image/*". */
  accept?: string;
  /** The verb each card's name starts with: "Open" or "Choose". */
  action: string;
  selected?: string;
  onPick: (asset: AssetRow) => void;
  onUploaded?: (ids: string[]) => void;
  pageSize?: number;
  /** For a field limited to a folder (INPUT-3) and narrowed by another field (INPUT-4): what is offered, and where uploads go. */
  scope?: AssetScope | undefined;
  /** Where it is, when the library keeps that in the address (ASSET-4). Kept here when not given. */
  place?: AssetPlace;
  onPlace?: (next: AssetPlace, how: { typing?: boolean }) => void;
  /** The address of a place, for the trail's links. */
  href?: (place: AssetPlace) => string;
  /** The folder to open in: the chosen asset's (ASSET-7). */
  start?: string | undefined;
  /** Assets can be selected and moved, and folders made, renamed, moved and removed (ASSET-5, ASSET-6, ASSET-10). */
  manage?: boolean;
}) {
  const env = useEnv();
  const toast = useToast();
  const columns = createMemo(() => listColumns(env.config, [ASSET_TYPE]));
  const filterContext: FilterContext = {
    config: env.config,
    get api() {
      return props.api;
    },
    get columns() {
      return columns();
    },
    pages: false,
  };
  /** The folder a picker is held to, or none. */
  const root = () => props.scope?.under;
  const startAt = () => (props.start && (!root() || isWithin(props.start, root()!)) ? props.start : (root() ?? ""));
  const [own, setOwn] = createSignal<AssetPlace>(() => defaultPlace(startAt()));
  const place = (): AssetPlace => props.place ?? own();
  // Held to a folder, "every asset" is that folder.
  const folder = () => place().folder || root() || "";
  const go = (patch: Partial<AssetPlace>, how: { typing?: boolean } = {}) => {
    const next = { ...place(), page: 1, ...patch };
    if (props.onPlace) props.onPlace(next, how);
    else setOwn(next);
  };
  const open = (path: string) => go({ folder: path === root() ? "" : path, search: "", everywhere: false });

  const [version, setVersion] = createSignal(0);
  const changed = () => setVersion((now) => now + 1);
  const tree = createMemo(() => {
    void version();
    return props.api.assetFolderTree();
  });
  const searching = () => place().search.trim() !== "";
  const pageSize = () => props.pageSize ?? 24;
  // Narrowed by the field it depends on; when none in the folder is named for it, the whole folder, and the browser says so.
  const result = createMemo(async () => {
    void version();
    const now = place();
    const here = folder();
    const within = root();
    // A search looks in the folder and those in it; from every asset, or those in none, it looks everywhere.
    const where: Partial<AssetQuery> = searching()
      ? now.everywhere || !here || here === UNFILED
        ? within
          ? { under: within }
          : {}
        : { under: here }
      : here === UNFILED
        ? { unfiled: true }
        : here
          ? { folder: here }
          : {};
    const asked: AssetQuery = {
      ...where,
      ...(now.search ? { search: now.search } : {}),
      ...(props.accept ? { accept: props.accept } : {}),
      ...(now.filter.items.length > 0 ? { filter: now.filter } : {}),
      ...(now.sort ? { sort: now.sort } : {}),
      ...(now.layout === "list" ? { withUse: true } : {}),
      page: now.page,
      pageSize: pageSize(),
    };
    const names = props.scope?.names;
    const api = props.api;
    const looking = searching();
    if (names && names.length > 0) {
      const narrowed = await api.listAssets({ ...asked, names });
      if (narrowed.total > 0) return { ...narrowed, narrowed: true };
      // A search that finds none of those named for it is still narrowed, as long as the folder has some.
      const { search: _search, ...unsearched } = asked;
      if (looking && (await api.listAssets({ ...unsearched, names, page: 1, pageSize: 1 })).total > 0) return { ...narrowed, narrowed: true };
    }
    return { ...(await api.listAssets(asked)), narrowed: false };
  });
  /** The folders in this one, shown first (ASSET-2): not while searching, and not among those in no folder. */
  const subfolders = createMemo(async () => {
    const here = folder();
    if (searching() || here === UNFILED || place().page > 1) return [];
    const all = (await tree()).folders;
    const totals = (path: string) => all.filter((each) => isWithin(each.path, path)).reduce((sum, each) => sum + each.assets, 0);
    return all.filter((each) => each.path !== here && (here ? each.path.startsWith(`${here}/`) : true) && !each.path.slice(here ? here.length + 1 : 0).includes("/")).map((each) => ({ path: each.path, total: totals(each.path) }));
  });

  // Folders fold away, and are a drawer where there's no room for them beside the grid.
  let frame: HTMLDivElement | undefined;
  const [narrow, setNarrow] = createSignal(false);
  const [folded, setFolded] = createSignal(false);
  const [drawer, setDrawer] = createSignal(false);
  onSettled(() => {
    if (!frame) return;
    // Measured after the frame is drawn: changing the layout from inside the observer would be measured again at once.
    let frameRequest = 0;
    const watch = new ResizeObserver(([entry]) => {
      cancelAnimationFrame(frameRequest);
      frameRequest = requestAnimationFrame(() => setNarrow((entry?.contentRect.width ?? NARROW) < NARROW));
    });
    watch.observe(frame);
    return () => {
      cancelAnimationFrame(frameRequest);
      watch.disconnect();
    };
  });

  // Selecting and moving, in the library.
  const [chosen, setChosen] = createSignal<ReadonlySet<string>>(new Set());
  const toggleChosen = (id: string, on: boolean) => {
    const next = new Set(chosen());
    if (on) next.add(id);
    else next.delete(id);
    setChosen(next);
  };
  const moveTo = async (ids: string[], into: string): Promise<SaveResult> => {
    const result = await props.api.moveAssets(ids, into);
    if (result.ok) {
      toast?.show({ title: into ? `Moved ${counted(ids.length)} to ${folderName(into)}` : `Moved ${counted(ids.length)} out of their folders`, tone: "success" });
      setChosen(new Set<string>());
      changed();
    } else toast?.show({ title: `Couldn't move ${counted(ids.length)}`, description: result.issues.map((issue) => issue.message).join(" "), tone: "danger" });
    return result;
  };
  // A folder in the pane takes assets dropped on it, as the tree does.
  const [over, setOver] = createSignal<string | undefined>();
  const dropOnto = (path: string) =>
    props.manage
      ? {
          onDragOver: (event: DragEvent) => {
            if (!event.dataTransfer?.types.includes(ASSETS_DRAG)) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setOver(path);
          },
          onDragLeave: () => setOver((now) => (now === path ? undefined : now)),
          onDrop: (event: DragEvent) => {
            if (!event.dataTransfer?.types.includes(ASSETS_DRAG)) return;
            event.preventDefault();
            event.stopPropagation();
            setOver(undefined);
            const ids = JSON.parse(event.dataTransfer.getData(ASSETS_DRAG) || "[]") as string[];
            if (ids.length > 0) void moveTo(ids, path);
          },
        }
      : {};
  const [dialog, setDialog] = createStore<{ open: "" | "new" | "rename" | "move" | "moveAssets" | "remove" }>({ open: "" });
  const show = (open: typeof dialog.open) => setDialog((draft) => void (draft.open = open));
  const close = () => show("");

  const [upload, setUpload] = createStore<{ busy: number; problems: string[]; over: boolean }>({ busy: 0, problems: [], over: false });
  let input: HTMLInputElement | undefined;
  async function send(files: File[]): Promise<void> {
    if (files.length === 0) return;
    setUpload((draft) => {
      draft.busy = files.length;
      draft.problems = [];
    });
    const done: string[] = [];
    const problems: string[] = [];
    const here = folder();
    const into = here && here !== UNFILED ? here : root();
    for (const file of files) {
      const sent = await props.api.uploadAsset(file, into ? { folder: into } : {});
      if (sent.ok) done.push(sent.id);
      else problems.push(`${file.name}: ${sent.issues.map((issue) => issue.message).join("; ")}`);
    }
    setUpload((draft) => {
      draft.busy = 0;
      draft.problems = problems;
    });
    if (done.length === 0) return;
    changed();
    toast?.show({ title: done.length === 1 ? "File uploaded" : `${done.length} files uploaded`, tone: "success" });
    props.onUploaded?.(done);
  }

  const real = () => folder() !== "" && folder() !== UNFILED;
  const here = () => (folder() === UNFILED ? "Not in a folder" : folder() ? folderName(folder()) : "All assets");
  const step = (path: string, label: string) => {
    const target = { ...place(), folder: path === root() ? "" : path, search: "", everywhere: false, page: 1 };
    return props.href ? (
      <a
        href={props.href(target)}
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          open(path);
        }}
      >
        {label}
      </a>
    ) : (
      <button type="button" class="cms-link-button" onClick={() => open(path)}>
        {label}
      </button>
    );
  };
  const steps = () => {
    const at = folder();
    const top = root();
    if (at === UNFILED) return [{ path: "", label: "All assets" }, { path: UNFILED, label: "Not in a folder" }];
    const trail = at ? trailOf(at).filter((path) => !top || isWithin(path, top)) : [];
    return [...(top ? [] : [{ path: "", label: "All assets" }]), ...trail.map((path) => ({ path, label: folderName(path) }))];
  };
  const removable = createMemo(async () => {
    const at = folder();
    const all = (await tree()).folders.filter((each) => isWithin(each.path, at));
    return { assets: all.reduce((sum, each) => sum + each.assets, 0), folders: Math.max(0, all.length - 1) };
  });
  const parentOf = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
  const join = (parent: string, name: string) => (parent ? `${parent}/${name}` : name);

  const makeFolder = async (name: string) => {
    const result = await props.api.makeAssetFolder(join(real() ? folder() : "", name));
    if (result.ok) {
      changed();
      toast?.show({ title: `Folder “${name}” created`, tone: "success" });
    }
    return result;
  };
  /** Renames or moves the folder shown, and goes where it went. */
  const moveFolder = async (to: string) => {
    const result = await props.api.moveAssetFolder(folder(), to);
    if (result.ok) {
      changed();
      open(to);
    }
    return result;
  };
  const renameFolder = (name: string) => moveFolder(join(parentOf(folder()), name));
  const moveFolderInto = (parent: string) => moveFolder(join(parent, folderName(folder())));

  const folders = () => (
    <Loading fallback={<Skeleton lines={6} />}>
      <FolderTree tree={tree()} selected={place().folder || root() || ""} root={root()} onSelect={(path) => (open(path), setDrawer(false))} onDrop={props.manage ? (ids, into) => void moveTo(ids, into) : undefined} />
    </Loading>
  );

  return (
    <div
      ref={frame}
      class="cms-asset-browser"
      data-over={upload.over ? "" : undefined}
      data-folders={narrow() || folded() ? undefined : ""}
      onDragOver={(event) => {
        if (!event.dataTransfer?.types.includes("Files")) return;
        event.preventDefault();
        setUpload((draft) => void (draft.over = true));
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setUpload((draft) => void (draft.over = false));
      }}
      onDrop={(event) => {
        if (!event.dataTransfer?.types.includes("Files")) return;
        event.preventDefault();
        setUpload((draft) => void (draft.over = false));
        void send([...(event.dataTransfer.files ?? [])]);
      }}
    >
      <Show when={!narrow() && !folded()}>
        <aside class="cms-asset-folders" aria-label="Folders">
          <div class="cms-asset-folders-head">
            <span class="cms-h4">Folders</span>
            <IconButton size="sm" icon={PanelLeftClose} label="Hide folders" onClick={() => setFolded(true)} />
          </div>
          {folders()}
        </aside>
      </Show>
      <div class="cms-asset-main">
        <div class="cms-asset-where">
          <Show when={narrow()}>
            <Button size="sm" icon={Folder} onClick={() => setDrawer(true)}>
              Folders
            </Button>
          </Show>
          <Show when={!narrow() && folded()}>
            <IconButton size="sm" icon={PanelLeftOpen} label="Show folders" onClick={() => setFolded(false)} />
          </Show>
          <nav class="cms-asset-trail" aria-label="Where this is">
            <ol>
              <For each={steps()}>
                {(each, index) => (
                  <li>
                    <Show when={index() < steps().length - 1} fallback={<span aria-current="location">{each.label}</span>}>
                      {step(each.path, each.label)}
                    </Show>
                  </li>
                )}
              </For>
            </ol>
          </nav>
          <Show when={props.manage}>
            <Button size="sm" variant="ghost" icon={FolderPlus} onClick={() => show("new")}>
              New folder
            </Button>
          </Show>
          <Show when={props.manage && real()}>
            <Menu
              label={`What to do with “${here()}”`}
              trigger={(trigger) => <IconButton size="sm" icon={Ellipsis} label={`Folder “${here()}”`} {...trigger} />}
              items={[
                { label: "Rename…", onSelect: () => show("rename") },
                { label: "Move…", onSelect: () => show("move") },
                { separator: true },
                { label: "Remove…", danger: true, onSelect: () => show("remove") },
              ]}
            />
          </Show>
        </div>
        <div class="cms-list-tools">
          <Input
            type="search"
            aria-label="Search assets"
            placeholder={real() && !(place().everywhere && searching()) ? `Search in ${here()}` : root() ? `Search in ${folderName(root()!)}` : "Search all assets"}
            value={place().search}
            leading={<Icon icon={Search} size="sm" />}
            onInput={(event) => go({ search: event.currentTarget.value }, { typing: true })}
          />
          <Show when={real() && folder() !== root() && searching()}>
            <SegmentedControl
              size="sm"
              label="Where to search"
              value={place().everywhere ? "everywhere" : "here"}
              options={[
                { value: "here", label: `In ${here()}` },
                { value: "everywhere", label: root() ? `In ${folderName(root()!)}` : "Everywhere" },
              ]}
              onChange={(value) => go({ everywhere: value === "everywhere" })}
            />
          </Show>
          <AddFilter context={filterContext} filter={() => place().filter} onChange={(filter) => go({ filter })} />
          <Select size="sm" aria-label="Sort" value={sortValue(place())} options={SORTS.map((each) => ({ value: each.value, label: each.label }))} onChange={(event) => {
              const picked = SORTS.find((each) => each.value === event.currentTarget.value);
              go(picked?.sort ? { sort: { ...picked.sort } } : { sort: undefined });
            }}
          />
          <SegmentedControl
            size="sm"
            label="Show as"
            value={place().layout}
            options={[
              { value: "grid", label: "Grid", icon: LayoutGrid },
              { value: "list", label: "List", icon: List },
            ]}
            onChange={(layout) => go({ layout, page: place().page })}
          />
          <span class="cms-asset-tools-end">
            <span role="status" class="cms-muted">
              {upload.busy > 0 ? (upload.busy === 1 ? "Uploading…" : `Uploading ${upload.busy} files…`) : ""}
            </span>
            <input
              ref={(element) => {
                input = element;
              }}
              type="file"
              hidden
              multiple
              accept={props.accept}
              onChange={(event) => {
                const files = [...(event.currentTarget.files ?? [])];
                event.currentTarget.value = "";
                void send(files);
              }}
            />
            <Button variant="primary" icon={Upload} disabled={upload.busy > 0} onClick={() => input?.click()}>
              Upload
            </Button>
          </span>
        </div>
        <FilterChips context={filterContext} filter={place().filter} latest={() => place().filter} onChange={(filter) => go({ filter })} />
        <Show when={props.scope?.narrowedBy}>
          {(by) => (
            <Loading>
              <p class="cms-muted" role="note">
                {result().narrowed ? `Showing the ones named for ${by()}.` : `None of these is named for ${by()}, so all of them are shown.`}
              </p>
            </Loading>
          )}
        </Show>
        <Show when={upload.problems.length > 0}>
          <Callout tone="danger" title="Some files didn't upload" role="alert">
            <ul class="cms-issues" aria-label="Upload problems">
              <For each={upload.problems}>{(problem) => <li>{problem}</li>}</For>
            </ul>
          </Callout>
        </Show>
        <Show when={props.manage && chosen().size > 0}>
          <div class="cms-bulk" role="toolbar" aria-label="Selected assets">
            <span>{`${chosen().size} selected`}</span>
            <Button size="sm" icon={Folder} onClick={() => show("moveAssets")}>
              Move to folder…
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setChosen(new Set<string>())}>
              Clear selection
            </Button>
          </div>
        </Show>
        <Loading fallback={<Skeleton lines={5} />}>
          <Show
            when={place().layout === "list"}
            fallback={
              <>
              <Show when={subfolders().length > 0}>
                <ul class="cms-folder-tiles" aria-label={folder() ? `Folders in ${here()}` : "Top-level folders"}>
                  <For each={subfolders()}>
                    {(each) => (
                      <li>
                        <button type="button" class="cms-folder-tile" data-drop={over() === each.path ? "" : undefined} {...dropOnto(each.path)} onClick={() => open(each.path)}>
                          <Icon icon={Folder} />
                          <span class="cms-folder-tile-name">
                            <span class="cms-sr-only">Open folder </span>
                            {folderName(each.path)}
                          </span>
                          <span class="cms-folder-tile-count">{counted(each.total)}</span>
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>
              <ul class="cms-asset-grid" aria-label="Assets">
                <For
                  each={result().rows}
                  fallback={
                    <Show when={subfolders().length === 0}>
                      <li class="cms-asset-none">
                        <EmptyState
                          icon={Images}
                          title="No assets."
                          description={searching() || place().filter.items.length > 0 ? "Nothing matches." : real() ? "This folder is empty. Upload files here, or move assets into it." : "Upload a file, or drag files here."}
                        />
                      </li>
                    </Show>
                  }
                >
                  {(asset) => (
                    <li class="cms-asset-item">
                      {/* Named by its own text, with the verb for screen readers: "Open harbor.jpg JPEG · 1600 × 1000". */}
                      <button
                        type="button"
                        class="cms-asset-card"
                        aria-pressed={props.selected === undefined ? undefined : props.selected === asset.id ? "true" : "false"}
                        draggable={props.manage ? "true" : undefined}
                        onDragStart={(event) => {
                          if (!props.manage || !event.dataTransfer) return;
                          const ids = chosen().has(asset.id) ? [...chosen()] : [asset.id];
                          event.dataTransfer.setData(ASSETS_DRAG, JSON.stringify(ids));
                          event.dataTransfer.effectAllowed = "move";
                        }}
                        onClick={() => props.onPick(asset)}
                      >
                        <span class="cms-asset-thumb">
                          <Show when={thumbnail(asset)} fallback={<Icon icon={FileText} size="lg" />}>
                            {(src) => <img src={src()} alt="" loading="lazy" />}
                          </Show>
                        </span>
                        <span class="cms-asset-name">
                          <span class="cms-sr-only">{`${props.action} `}</span>
                          {assetName(asset)}
                        </span>
                        <span class="cms-asset-facts">{assetFacts(asset)}</span>
                      </button>
                      <Show when={props.manage}>
                        <Checkbox class="cms-asset-select" aria-label={`Select ${assetName(asset)}`} checked={chosen().has(asset.id)} onChange={(event) => toggleChosen(asset.id, event.currentTarget.checked)} />
                      </Show>
                      <Show when={searching()}>{whereFiled(asset)}</Show>
                    </li>
                  )}
                </For>
              </ul>
              </>
            }
          >
            <table class="cms-table cms-asset-table" aria-label="Assets">
              <thead>
                <tr>
                  <Show when={props.manage}>
                    <th class="cms-table-select">
                      <span class="cms-sr-only">Selected</span>
                    </th>
                  </Show>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Dimensions</th>
                  <th>Folder</th>
                  <th>Referenced by</th>
                </tr>
              </thead>
              <tbody>
                <For each={subfolders()}>
                  {(each) => (
                    <tr>
                      <Show when={props.manage}>
                        <td />
                      </Show>
                      <td>
                        <button type="button" class="cms-link-button cms-asset-row-name" data-drop={over() === each.path ? "" : undefined} {...dropOnto(each.path)} onClick={() => open(each.path)}>
                          <Icon icon={Folder} />
                          <span class="cms-sr-only">Open folder </span>
                          {folderName(each.path)}
                        </button>
                      </td>
                      <td class="cms-muted">Folder</td>
                      <td class="cms-muted">{counted(each.total)}</td>
                      <td />
                      <td />
                      <td />
                    </tr>
                  )}
                </For>
                <For
                  each={result().rows}
                  fallback={
                    <Show when={subfolders().length === 0}>
                      <tr>
                        <td colspan={7} class="cms-muted">
                          {searching() || place().filter.items.length > 0 ? "Nothing matches." : "No assets."}
                        </td>
                      </tr>
                    </Show>
                  }
                >
                  {(asset) => (
                    <tr>
                      <Show when={props.manage}>
                        <td class="cms-table-select">
                          <Checkbox aria-label={`Select ${assetName(asset)}`} checked={chosen().has(asset.id)} onChange={(event) => toggleChosen(asset.id, event.currentTarget.checked)} />
                        </td>
                      </Show>
                      <td>
                        <button
                          type="button"
                          class="cms-link-button cms-asset-row-name"
                          aria-pressed={props.selected === undefined ? undefined : props.selected === asset.id ? "true" : "false"}
                          draggable={props.manage ? "true" : undefined}
                          onDragStart={(event) => {
                            if (!props.manage || !event.dataTransfer) return;
                            event.dataTransfer.setData(ASSETS_DRAG, JSON.stringify(chosen().has(asset.id) ? [...chosen()] : [asset.id]));
                            event.dataTransfer.effectAllowed = "move";
                          }}
                          onClick={() => props.onPick(asset)}
                        >
                          <Show when={thumbnail(asset, 80)} fallback={<Icon icon={FileText} />}>
                            {(src) => <img class="cms-asset-row-thumb" src={src()} alt="" loading="lazy" />}
                          </Show>
                          <span class="cms-sr-only">{`${props.action} `}</span>
                          {assetName(asset)}
                        </button>
                      </td>
                      <td class="cms-muted">{(asset.mime ?? "").split("/")[1]?.replace("+xml", "").toUpperCase() ?? ""}</td>
                      <td>{formatBytes(asset.size)}</td>
                      <td>{asset.width && asset.height ? `${asset.width} × ${asset.height}` : ""}</td>
                      <td>{whereFiled(asset, false)}</td>
                      <td>{asset.uses ? (asset.uses === 1 ? "1 entry" : `${asset.uses} entries`) : <span class="cms-muted">None</span>}</td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </Show>
          {/* A folder that holds only folders has no page of assets to count (SMALL-3). */}
          <Show when={result().total > 0}>
          <div class="cms-pager">
            <span role="status" class="cms-muted">
              {`${(place().page - 1) * pageSize() + 1}–${Math.min(place().page * pageSize(), result().total)}`} of {result().total}
            </span>
            <Button size="sm" icon={ChevronLeft} disabled={place().page === 1} onClick={() => go({ page: place().page - 1 })}>
              Previous
            </Button>
            <Button size="sm" iconEnd={ChevronRight} disabled={place().page * pageSize() >= result().total} onClick={() => go({ page: place().page + 1 })}>
              Next
            </Button>
          </div>
          </Show>
        </Loading>
      </div>
      <p class="cms-asset-drop-note" aria-hidden="true">
        Drop files to upload
      </p>
      <Show when={narrow()}>
        <Dialog open={drawer()} onClose={() => setDrawer(false)} title="Folders" class="cms-drawer cms-drawer-start">
          {folders()}
        </Dialog>
      </Show>
      <Show when={props.manage}>
        <Loading>
          <FolderNameDialog
            open={dialog.open === "new"}
            title={real() ? `New folder in “${here()}”` : "New folder"}
            confirm="Create folder"
            onClose={close}
            onSubmit={makeFolder}
          />
          <FolderNameDialog
            open={dialog.open === "rename"}
            title={`Rename “${here()}”`}
            confirm="Rename"
            initial={here()}
            onClose={close}
            onSubmit={renameFolder}
          />
          <FolderPickDialog
            open={dialog.open === "move"}
            title={`Move “${here()}” to…`}
            confirm="Move here"
            none="Top level"
            tree={tree()}
            skip={folder()}
            onClose={close}
            onPick={moveFolderInto}
          />
          <FolderPickDialog
            open={dialog.open === "moveAssets"}
            title={`Move ${counted(chosen().size)} to…`}
            confirm="Move here"
            none="Not in a folder"
            tree={tree()}
            onClose={close}
            onPick={(into) => moveTo([...chosen()], into)}
          />
          <ConfirmDialog
            open={dialog.open === "remove"}
            title={`Remove “${here()}”?`}
            confirm="Remove folder"
            blocked={removable().assets + removable().folders > 0}
            onClose={close}
            onConfirm={() => {
              const path = folder();
              close();
              void props.api.removeAssetFolder(path).then((result) => {
                if (!result.ok) return void toast?.show({ title: "Couldn't remove the folder", description: result.issues.map((issue) => issue.message).join(" "), tone: "danger" });
                toast?.show({ title: `Folder “${folderName(path)}” removed` });
                changed();
                open(parentOf(path));
              });
            }}
          >
            <Show when={removable().assets + removable().folders > 0} fallback={<p>It's empty, so nothing else changes.</p>}>
              <p>{`It holds ${[removable().assets ? counted(removable().assets) : "", removable().folders ? counted(removable().folders, "folder") : ""].filter(Boolean).join(" and ")}, so it can't be removed. Move them out first.`}</p>
            </Show>
          </ConfirmDialog>
        </Loading>
      </Show>
    </div>
  );

  /** Which folder an asset is in, as a link to it (ASSET-3). */
  function whereFiled(asset: AssetRow, named = true) {
    return (
      <Show when={asset.folder} fallback={<span class="cms-asset-in cms-muted">Not in a folder</span>}>
        {(path) => (
          <span class="cms-asset-in">
            <Show when={named}>
              <span class="cms-sr-only">In </span>
            </Show>
            {step(path(), path())}
          </span>
        )}
      </Show>
    );
  }
}
