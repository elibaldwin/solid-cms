import { Button, Callout, EmptyState, Icon, Input, Select, Skeleton, useToast } from "@cms/ui";
import { ChevronLeft, ChevronRight, FileText, Images, Search, Upload } from "@cms/ui/icons";
import { For, Loading, Show, createMemo, createStore } from "solid-js";
import type { AssetRow, EditorApi } from "../../api";
import { assetFacts, assetName, thumbnail } from "./model";

const ALL = "";

export interface AssetScope {
  under?: string;
  names?: string[];
  narrowedBy?: string;
}

/**
 * The asset library as a grid: search, a folder filter, upload by button or by dropping files on it, and paging.
 * The library screen opens what is clicked; the picker chooses it.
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
}) {
  const toast = useToast();
  const [query, setQuery] = createStore({ search: "", folder: ALL, page: 1, version: 0 });
  const [upload, setUpload] = createStore<{ busy: number; problems: string[]; over: boolean }>({ busy: 0, problems: [], over: false });
  const pageSize = () => props.pageSize ?? 24;
  // Reading the version is what makes an upload fetch the list again.
  // Narrowed by the field it depends on; when none in the folder is named for it, the whole folder, and the browser says so.
  const result = createMemo(async () => {
    void query.version;
    const asked = {
      ...(query.search ? { search: query.search } : {}),
      ...(query.folder ? { folder: query.folder } : {}),
      ...(props.scope?.under ? { under: props.scope.under } : {}),
      ...(props.accept ? { accept: props.accept } : {}),
      page: query.page,
      pageSize: pageSize(),
    };
    const names = props.scope?.names;
    const searching = query.search !== "";
    const api = props.api;
    if (names && names.length > 0) {
      const narrowed = await api.listAssets({ ...asked, names });
      if (narrowed.total > 0 || searching) return { ...narrowed, narrowed: true };
    }
    return { ...(await api.listAssets(asked)), narrowed: false };
  });
  const folders = createMemo(() => {
    void query.version;
    return props.api.assetFolders();
  });
  let input: HTMLInputElement | undefined;

  async function send(files: File[]): Promise<void> {
    if (files.length === 0) return;
    setUpload((draft) => {
      draft.busy = files.length;
      draft.problems = [];
    });
    const done: string[] = [];
    const problems: string[] = [];
    for (const file of files) {
      const into = query.folder || props.scope?.under;
      const sent = await props.api.uploadAsset(file, into ? { folder: into } : {});
      if (sent.ok) done.push(sent.id);
      else problems.push(`${file.name}: ${sent.issues.map((issue) => issue.message).join("; ")}`);
    }
    setUpload((draft) => {
      draft.busy = 0;
      draft.problems = problems;
    });
    if (done.length === 0) return;
    setQuery((draft) => {
      draft.version += 1;
      draft.page = 1;
    });
    toast?.show({ title: done.length === 1 ? "File uploaded" : `${done.length} files uploaded`, tone: "success" });
    props.onUploaded?.(done);
  }

  return (
    <div
      class="cms-asset-browser"
      data-over={upload.over ? "" : undefined}
      onDragOver={(event) => {
        if (!event.dataTransfer?.types.includes("Files")) return;
        event.preventDefault();
        setUpload((draft) => void (draft.over = true));
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setUpload((draft) => void (draft.over = false));
      }}
      onDrop={(event) => {
        event.preventDefault();
        setUpload((draft) => void (draft.over = false));
        void send([...(event.dataTransfer?.files ?? [])]);
      }}
    >
      <div class="cms-list-tools">
        <Input
          type="search"
          aria-label="Search assets"
          placeholder="Search"
          leading={<Icon icon={Search} size="sm" />}
          onInput={(event) => {
            const search = event.currentTarget.value;
            setQuery((draft) => {
              draft.search = search;
              draft.page = 1;
            });
          }}
        />
        <Show when={!props.scope?.under} fallback={<span class="cms-muted">{`In ${props.scope!.under}`}</span>}>
        <Loading fallback={<Select aria-label="Folder" disabled options={[{ value: ALL, label: "All folders" }]} />}>
          <Select
            aria-label="Folder"
            value={query.folder}
            options={[{ value: ALL, label: "All folders" }, ...folders().map((folder) => ({ value: folder, label: folder }))]}
            onChange={(event) => {
              const folder = event.currentTarget.value;
              setQuery((draft) => {
                draft.folder = folder;
                draft.page = 1;
              });
            }}
          />
        </Loading>
        </Show>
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
      <Loading fallback={<Skeleton lines={5} />}>
        <ul class="cms-asset-grid" aria-label="Assets">
          <For
            each={result().rows}
            fallback={
              <li class="cms-asset-none">
                <EmptyState icon={Images} title="No assets." description={query.search || query.folder ? "Nothing matches." : "Upload a file, or drag files here."} />
              </li>
            }
          >
            {(asset) => (
              <li>
                {/* Named by its own text, with the verb for screen readers: "Open harbor.jpg JPEG · 1600 × 1000". */}
                <button
                  type="button"
                  class="cms-asset-card"
                  aria-pressed={props.selected === undefined ? undefined : props.selected === asset.id ? "true" : "false"}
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
              </li>
            )}
          </For>
        </ul>
        <div class="cms-pager">
          <span role="status" class="cms-muted">
            {result().total === 0 ? "0" : `${(query.page - 1) * pageSize() + 1}–${Math.min(query.page * pageSize(), result().total)}`} of {result().total}
          </span>
          <Button size="sm" icon={ChevronLeft} disabled={query.page === 1} onClick={() => setQuery((draft) => void (draft.page -= 1))}>
            Previous
          </Button>
          <Button size="sm" iconEnd={ChevronRight} disabled={query.page * pageSize() >= result().total} onClick={() => setQuery((draft) => void (draft.page += 1))}>
            Next
          </Button>
        </div>
      </Loading>
      <p class="cms-asset-drop-note" aria-hidden="true">
        Drop files to upload
      </p>
    </div>
  );
}
