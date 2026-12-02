import { ASSET_TYPE, listColumns } from "@cms/core";
import { Button, Callout, Checkbox, DataTable, Dialog, EmptyState, Icon, IconButton, Input, Menu, Pager, SegmentedControl, Select, SelectionBar, Skeleton, fullText, useToast, type TableColumn } from "@cms/ui";
import { Ellipsis, FileText, Folder, FolderPlus, Images, LayoutGrid, List, PanelLeftClose, PanelLeftOpen, Search, Trash2, Upload } from "@cms/ui/icons";
import { For, Loading, Show, createEffect, createMemo, createSignal, createStore, onSettled } from "solid-js";
import type { AssetQuery, AssetRow, EditorApi, SaveResult } from "../../api";
import { useEnv } from "../../shell/env";
import { BulkDeleteDialog } from "../BulkDelete";
import { ConfirmDialog } from "../ConfirmDialog";
import { PAGE_SIZES } from "../view";
import { AddFilter, FilterRows, createFilterEditor, type FilterContext } from "../FilterBar";
import { FolderNameDialog, FolderPickDialog } from "./FolderDialogs";
import { ASSETS_DRAG, FolderTree } from "./FolderTree";
import { assetFacts, assetName, formatBytes, thumbnail } from "./model";
import { ASSET_PAGE_SIZE, SORTS, UNFILED, defaultPlace, folderName, isWithin, sortValue, trailOf, type AssetPlace } from "./place";

export interface AssetScope {
  under?: string;
  names?: string[];
  narrowedBy?: string;
}

/** Below this width the folders are a drawer, opened from a button, rather than a column beside the grid. */
const NARROW = 720;
const counted = (count: number, noun = "asset") => `${count} ${noun}${count === 1 ? "" : "s"}`;
/** The page size a picker starts at. */
const PICKER_PAGE_SIZE = 25;

/** A row of the list layout: a folder in this one, or an asset. */
type ListItem = { folder: { path: string; total: number }; asset?: undefined } | { asset: AssetRow; folder?: undefined };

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
  const filters = createFilterEditor(filterContext, () => place().filter, (filter) => go({ filter }));

  const [version, setVersion] = createSignal(0);
  const changed = () => setVersion((now) => now + 1);
  const tree = createMemo(() => {
    void version();
    return props.api.assetFolderTree();
  });
  const searching = () => place().search.trim() !== "";
  // Rows a page (TABLE-3): the address's, else the size chosen for the library or the picker, else the list's own. The
  // grid takes the whole rows nearest it at the columns it has (TABLE-8), so only the last page has a short row.
  const sizeKey = () => (props.manage ? "list.size.asset" : "list.size.$assetPicker");
  const chosenSize = () => {
    const stored = env.preference(sizeKey());
    return place().size ?? (typeof stored === "number" && PAGE_SIZES.includes(stored) ? stored : (props.pageSize ?? (props.manage ? ASSET_PAGE_SIZE : PICKER_PAGE_SIZE)));
  };
  const [gridColumns, setGridColumns] = createSignal(0);
  /** The whole rows nearest a list size, at the columns the grid has. */
  const wholeRows = (size: number, columns: number) => Math.max(1, Math.min(Math.round(size / columns), Math.floor(PAGE_SIZES.at(-1)! / columns))) * columns;
  const pageSize = () => {
    const columns = gridColumns();
    if (place().layout === "list" || columns === 0) return chosenSize();
    return wholeRows(chosenSize(), columns);
  };
  const setSize = (size: number) => {
    env.setPreference(sizeKey(), size);
    go({ size });
  };
  // Over the grid the choices are what a page really shows, each list size as whole rows, the same count offered once
  // (PER-1). A choice is kept as the list size it stands for, so the list and another width read it too (PER-2).
  const gridSizes = () => [...new Set(PAGE_SIZES.map((size) => wholeRows(size, gridColumns())))];
  const setGridSize = (count: number) => {
    const standing = PAGE_SIZES.filter((size) => wholeRows(size, gridColumns()) === count);
    setSize(standing.includes(chosenSize() as (typeof PAGE_SIZES)[number]) ? chosenSize() : (standing[0] ?? chosenSize()));
  };
  // The grid's columns, counted as its stylesheet lays them out: a measuring grid with nothing in it, as wide as the real one.
  let probe: HTMLElement | undefined;
  createEffect(
    () => place().layout,
    (layout) => {
      const grid = probe;
      if (layout !== "grid" || !grid) return;
      const count = () => setGridColumns(getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length);
      const watch = new ResizeObserver(count);
      watch.observe(grid);
      count();
      return () => watch.disconnect();
    },
  );
  // Narrowed by the field it depends on; when none in the folder is named for it, the whole folder, and the browser says so.
  const result = createMemo(async () => {
    void version();
    const now = place();
    // The grid's page is whole rows, so it is asked for once its columns are counted.
    if (now.layout === "grid" && gridColumns() === 0) return new Promise<never>(() => {});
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

  // Selecting, moving and deleting, in the library (SEL-2): kept while paging, searching, filtering and changing folder
  // or layout, and cleared on leaving the library or once an action on them is done.
  const [chosen, setChosen] = createSignal<ReadonlySet<string>>(new Set());
  const [shownIds, setShownIds] = createSignal<string[]>([]);
  createEffect(
    () => result().rows.map((row) => row.id),
    (ids) => void setShownIds(ids),
  );
  const hiddenChosen = () => [...chosen()].filter((id) => !shownIds().includes(id)).length;
  const [deleting, setDeleting] = createSignal<string[] | null>(null);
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

  // The list layout is the one table (TABLE-7): sorted from its headings, its widths the person's, a name cut with an ellipsis.
  const listRows = (): ListItem[] => [...subfolders().map((each) => ({ folder: each })), ...result().rows.map((asset) => ({ asset }))];
  const sortBy = (field: string) => {
    const now = place().sort ?? { field: "filename", direction: "asc" as const };
    go({ sort: now.field !== field ? { field, direction: "asc" } : now.direction === "asc" ? { field, direction: "desc" } : undefined });
  };
  const widthsKey = () => (props.manage ? "list.widths.asset" : "list.widths.$assetPicker");
  const listWidths = (): Record<string, number> => {
    const stored = env.preference(widthsKey());
    return stored && typeof stored === "object" && !Array.isArray(stored) ? (stored as Record<string, number>) : {};
  };
  const resizeColumn = (column: string, width: number | undefined) => {
    const { [column]: _, ...rest } = listWidths();
    env.setPreference(widthsKey(), width === undefined ? rest : { ...rest, [column]: width });
  };
  const listColumnsOf = (): TableColumn<ListItem>[] => [
    {
      id: "filename",
      header: "Name",
      sortable: true,
      fill: true,
      cell: (row) =>
        row.folder ? (
          <button type="button" class="cms-link-button cms-asset-row-name" data-drop={over() === row.folder.path ? "" : undefined} {...dropOnto(row.folder.path)} onClick={() => open(row.folder.path)}>
            <Icon icon={Folder} />
            <span class="cms-truncate" ref={fullText()}>
              <span class="cms-sr-only">Open folder </span>
              {folderName(row.folder.path)}
            </span>
          </button>
        ) : (
          <button
            type="button"
            class="cms-link-button cms-asset-row-name"
            aria-pressed={props.selected === undefined ? undefined : props.selected === row.asset.id ? "true" : "false"}
            draggable={props.manage ? "true" : undefined}
            onDragStart={(event) => {
              if (!props.manage || !event.dataTransfer) return;
              event.dataTransfer.setData(ASSETS_DRAG, JSON.stringify(chosen().has(row.asset.id) ? [...chosen()] : [row.asset.id]));
              event.dataTransfer.effectAllowed = "move";
            }}
            onClick={() => props.onPick(row.asset)}
          >
            <span class="cms-asset-row-thumb">
              <Show when={thumbnail(row.asset)} fallback={<Icon icon={FileText} />}>
                {(src) => <img src={src()} alt="" loading="lazy" />}
              </Show>
            </span>
            <span class="cms-truncate" ref={fullText()}>
              <span class="cms-sr-only">{`${props.action} `}</span>
              {assetName(row.asset)}
            </span>
          </button>
        ),
    },
    { id: "mime", header: "Type", sortable: true, cellClass: "cms-muted", cell: (row) => (row.folder ? "Folder" : ((row.asset.mime ?? "").split("/")[1]?.replace("+xml", "").toUpperCase() ?? "")) },
    { id: "size", header: "Size", sortable: true, cell: (row) => (row.folder ? <span class="cms-muted">{counted(row.folder.total)}</span> : formatBytes(row.asset.size)) },
    { id: "width", header: "Dimensions", sortable: true, cell: (row) => (row.asset?.width && row.asset.height ? `${row.asset.width} × ${row.asset.height}` : "") },
    { id: "folder", header: "Folder", sortable: true, capped: true, cell: (row) => (row.asset ? <span class="cms-truncate">{whereFiled(row.asset, false)}</span> : "") },
    { id: "uses", header: "Referenced by", cell: (row) => (row.folder ? "" : row.asset.uses ? (row.asset.uses === 1 ? "1 entry" : `${row.asset.uses} entries`) : <span class="cms-muted">None</span>) },
  ];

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
          <div class="cms-asset-folders-tree">{folders()}</div>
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
        <SelectionBar
          count={props.manage ? chosen().size : 0}
          hidden={hiddenChosen()}
          label="Selected assets"
          onClear={() => setChosen(new Set<string>())}
          tools={
            <>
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
          <AddFilter editor={filters} />
          {/* The sort, the layout and Upload wrap together, so Upload is never alone on a row. */}
          <span class="cms-asset-tools-rest">
            {/* The list sorts from its headings (TABLE-7); the grid keeps its select. */}
            <Show when={place().layout === "grid"}>
              <Select size="sm" aria-label="Sort" value={sortValue(place())} options={SORTS.map((each) => ({ value: each.value, label: each.label }))} onChange={(event) => {
                  const picked = SORTS.find((each) => each.value === event.currentTarget.value);
                  go(picked?.sort ? { sort: { ...picked.sort } } : { sort: undefined });
                }}
              />
            </Show>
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
          </span>
            </>
          }
        >
          <Button size="sm" icon={Folder} onClick={() => show("moveAssets")}>
            Move to folder…
          </Button>
          <Button size="sm" variant="danger" icon={Trash2} onClick={() => setDeleting([...chosen()])}>
            Delete…
          </Button>
        </SelectionBar>
        <FilterRows editor={filters} />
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
        <Show
          when={place().layout === "list"}
          fallback={
            <>
              <div class="cms-asset-scroll">
                <ul
                  class="cms-asset-grid cms-asset-grid-probe"
                  aria-hidden="true"
                  ref={(element) => {
                    probe = element;
                  }}
                >
                  <li />
                </ul>
                <Loading fallback={<Skeleton lines={5} />}>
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
                </Loading>
              </div>
              {/* A folder that holds only folders has no page of assets to count (SMALL-3). */}
              <Loading>
                <Show when={result().total > 0}>
                  <Pager page={place().page} size={pageSize()} total={result().total} onPage={(page) => go({ page })} sizes={gridSizes()} sizeLabel="Per page" onSize={setGridSize} />
                </Show>
              </Loading>
            </>
          }
        >
          <Loading fallback={<Skeleton lines={5} />}>
            <DataTable
              label="Assets"
              class="cms-asset-table"
              layoutKey={`assets|${props.manage ? "library" : "picker"}`}
              columns={listColumnsOf()}
              rows={listRows()}
              rowKey={(row) => (row.asset ? row.asset.id : `folder:${row.folder.path}`)}
              sort={place().sort ? { column: place().sort!.field, direction: place().sort!.direction } : { column: "filename", direction: "asc" }}
              onSort={sortBy}
              widths={listWidths()}
              onResize={resizeColumn}
              {...(props.manage
                ? {
                    selection: {
                      has: (key: string) => chosen().has(key),
                      selectable: (row: ListItem) => !!row.asset,
                      toggle: (row: ListItem) => {
                        if (row.asset) toggleChosen(row.asset.id, !chosen().has(row.asset.id));
                      },
                      page: (on: boolean) => {
                        const next = new Set(chosen());
                        for (const row of result().rows) {
                          if (on) next.add(row.id);
                          else next.delete(row.id);
                        }
                        setChosen(next);
                      },
                      rowLabel: (row: ListItem) => (row.asset ? assetName(row.asset) : folderName(row.folder.path)),
                      pageLabel: "Select every asset shown",
                    },
                  }
                : {})}
              empty={<p class="cms-muted">{searching() || place().filter.items.length > 0 ? "Nothing matches." : "No assets."}</p>}
              footer={
                <Show when={result().total > 0}>
                  <Pager page={place().page} size={pageSize()} total={result().total} onPage={(page) => go({ page })} onSize={setSize} />
                </Show>
              }
            />
          </Loading>
        </Show>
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
          <BulkDeleteDialog
            ids={deleting()}
            pages={false}
            assets
            hidden={hiddenChosen()}
            onClose={() => setDeleting(null)}
            onDone={() => {
              setChosen(new Set<string>());
              changed();
            }}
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
