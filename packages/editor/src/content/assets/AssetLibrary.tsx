import { ASSET_TYPE, listColumns, type Issue } from "@cms/core";
import { Button, Callout, Combobox, EmptyState, Field, Icon, Input, Skeleton, Slider, useToast } from "@cms/ui";
import { ExternalLink, FileText, Trash2 } from "@cms/ui/icons";
import { For, Show, createEffect, createMemo, createSignal, createStore, onSettled } from "solid-js";
import type { AssetRow, LoadedAsset } from "../../api";
import { PageHead, PageHeader } from "../../shell/AppShell";
import { useEnv } from "../../shell/env";
import { fieldProblem } from "../../shell/labels";
import { AssetBrowser } from "./AssetBrowser";
import { WhereUsed } from "../UsageList";
import { ConfirmDialog } from "../ConfirmDialog";
import { LeaveWarning } from "../LeaveWarning";
import { assetFacts, assetName, isImage, thumbnail } from "./model";
import { readPlace, writePlace, type AssetPlace } from "./place";
import { rememberView, rememberedView } from "../view";

const assetsUrl = (basePath: string) => `${basePath}/assets`;

const PLACE = "$assets";

/** Every asset, to browse, search, upload to and open. Where it is is the address's (ASSET-4), so Back returns there. */
export function AssetLibrary() {
  const env = useEnv();
  const columns = createMemo(() => listColumns(env.config, [ASSET_TYPE]));
  const read = createMemo(() => readPlace(env.router.search(), columns()));
  createEffect(
    () => env.router.search(),
    (search) => void rememberView(PLACE, search),
  );
  // Typing a search changes the address in place: one history entry for the words, not one a letter.
  let typing = false;
  const show = (next: AssetPlace, how: { typing?: boolean }) => {
    const url = assetsUrl(env.basePath) + writePlace(next);
    if (how.typing && typing) env.router.replace(url);
    else env.router.navigate(url);
    typing = how.typing ?? false;
  };
  return (
    <div class="cms-page" data-list="">
      <PageHeader title="Assets" description="All images and files." />
      <Show when={read().dropped.length > 0}>
        <Callout tone="warning">Couldn't use part of this view, so it was left out: {read().dropped.join("; ")}.</Callout>
      </Show>
      <AssetBrowser
        api={env.api}
        action="Open"
        manage
        place={read().place}
        onPlace={show}
        href={(place) => assetsUrl(env.basePath) + writePlace(place)}
        onPick={(asset) => env.router.navigate(`${assetsUrl(env.basePath)}/${encodeURIComponent(asset.id)}`)}
      />
    </div>
  );
}

interface Values {
  alt: string;
  credit: string;
  license: string;
  folder: string;
  focalX: number;
  focalY: number;
}

const valuesOf = (asset: AssetRow): Values => ({
  alt: asset.alt ?? "",
  credit: asset.credit ?? "",
  license: asset.license ?? "",
  folder: asset.folder ?? "",
  focalX: Math.round((asset.focalX ?? 0.5) * 100),
  focalY: Math.round((asset.focalY ?? 0.5) * 100),
});

/** One asset: what it is, what is said about it, the point crops keep in view, and where it is used. */
export function AssetDetail(props: { id: string }) {
  const env = useEnv();
  const toast = useToast();
  const [state, setState] = createStore<{
    status: "loading" | "ready" | "missing";
    asset: AssetRow | null;
    usage: LoadedAsset["usage"];
    folders: string[];
    values: Values;
    issues: Issue[];
    note: string;
  }>({ status: "loading", asset: null, usage: { total: 0, byType: [], usages: [] }, folders: [], values: valuesOf({ id: "", url: "" }), issues: [], note: "" });

  async function load(): Promise<void> {
    const [loaded, folders] = await Promise.all([env.api.loadAsset(props.id), env.api.assetFolders()]);
    setState((draft) => {
      if (!loaded) return void (draft.status = "missing");
      draft.asset = loaded.asset;
      draft.usage = loaded.usage;
      draft.folders = folders;
      draft.values = valuesOf(loaded.asset);
      draft.status = "ready";
    });
  }
  onSettled(() => void load());

  // SAFE-14: details changed here and not saved yet.
  const unsaved = () => state.status === "ready" && state.asset !== null && JSON.stringify(state.values) !== JSON.stringify(valuesOf(state.asset));
  const set = <K extends keyof Values>(name: K, value: Values[K]) =>
    setState((draft) => {
      draft.values[name] = value;
      draft.note = "Unsaved changes";
    });
  const save = async () => {
    const { focalX, focalY, ...text } = state.values;
    const result = await env.api.updateAsset(props.id, { ...text, focalX: focalX / 100, focalY: focalY / 100 });
    setState((draft) => {
      draft.issues = result.ok ? [] : result.issues;
      draft.note = result.ok ? "Saved" : "Not saved";
    });
    if (result.ok) {
      toast?.show({ title: "Asset saved", tone: "success" });
      await load();
      setState((draft) => void (draft.note = "Saved"));
    }
  };
  // Deleting a file can't be undone, so it is asked about first (UNDO-4).
  const [deleting, setDeleting] = createSignal(false);
  const remove = async () => {
    setDeleting(false);
    const result = await env.api.deleteAsset(props.id);
    if (result.ok) {
      toast?.show({ title: "Asset deleted" });
      env.router.navigate(assetsUrl(env.basePath), { force: true });
    } else setState((draft) => void ((draft.issues = result.issues), (draft.note = "Not deleted")));
  };
  /** A click or drag on the picture puts the focal point there. */
  const point = (event: PointerEvent & { currentTarget: HTMLElement }) => {
    if (event.type === "pointermove" && event.buttons !== 1) return;
    const box = event.currentTarget.getBoundingClientRect();
    const within = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 100);
    set("focalX", within((event.clientX - box.left) / box.width));
    set("focalY", within((event.clientY - box.top) / box.height));
  };
  const position = () => `${state.values.focalX}% ${state.values.focalY}%`;

  return (
    <div class="cms-page">
      <Show
        when={state.status === "ready" ? state.asset : undefined}
        fallback={
          <Show when={state.status === "missing"} fallback={<Skeleton lines={6} />}>
            <EmptyState title="This asset doesn't exist." description="It may have been deleted.">
              <a class="cms-button" data-variant="secondary" {...env.router.link(assetsUrl(env.basePath))}>
                Back to assets
              </a>
            </EmptyState>
          </Show>
        }
      >
        {(asset) => (
          <>
            <PageHead>
              <PageHeader title={assetName(asset())} description={assetFacts(asset())} back={{ label: "Assets", to: assetsUrl(env.basePath) + rememberedView(PLACE) }} />
              <div class="cms-form-actions">
                <span role="status" class="cms-form-status">
                  {state.note}
                </span>
                <LeaveWarning unsaved={unsaved}>Your changes to this asset's details aren't saved. Leaving discards them.</LeaveWarning>
                <div class="cms-form-buttons">
                  <a class="cms-button" data-variant="ghost" href={asset().url} target="_blank" rel="noreferrer">
                    <Icon icon={ExternalLink} />
                    Open file
                  </a>
                  <span class="cms-form-main">
                    <Button variant="ghost" icon={Trash2} onClick={() => setDeleting(true)}>
                      Delete
                    </Button>
                    <ConfirmDialog open={deleting()} title={`Delete “${assetName(asset())}”?`} confirm="Delete asset" blocked={state.usage.total > 0} onConfirm={() => void remove()} onClose={() => setDeleting(false)}>
                      <Show when={state.usage.total > 0} fallback={<p>Nothing references this asset. Deleting it can't be undone.</p>}>
                        <p>This asset can't be deleted while other content references it. Remove the references in these places first.</p>
                        <WhereUsed id={asset().id} usage={state.usage} label="Referenced by" />
                      </Show>
                    </ConfirmDialog>
                    <Button variant="primary" onClick={() => void save()}>
                      Save
                    </Button>
                  </span>
                </div>
              </div>
            </PageHead>
            <Show when={state.issues.length > 0}>
              <Callout tone="danger" title="Failed to save your changes" role="alert">
                <ul class="cms-issues" aria-label="Problems">
                  <For each={state.issues}>{(issue) => <li>{fieldProblem(issue.path, issue.message)}</li>}</For>
                </ul>
              </Callout>
            </Show>

            <div class="cms-asset-detail">
              <div class="cms-card">
                <Show
                  when={isImage(asset()) ? thumbnail(asset(), 1024) : undefined}
                  fallback={
                    <div class="cms-asset-file">
                      <Icon icon={FileText} size="lg" />
                      <span>{assetName(asset())}</span>
                    </div>
                  }
                >
                  {(src) => (
                    <>
                      <h2 class="cms-h3">Focal point</h2>
                      <p class="cms-muted">Click the part of the image that should stay visible when it's cropped.</p>
                      <div class="cms-focal" onPointerDown={point} onPointerMove={point}>
                        {/* Its own size, so the frame is there to click before the picture has arrived. */}
                        <img src={src()} alt={state.values.alt} width={asset().width} height={asset().height} draggable="false" />
                        <span class="cms-focal-point" style={{ left: `${state.values.focalX}%`, top: `${state.values.focalY}%` }} aria-hidden="true" />
                      </div>
                      <div class="cms-focal-sliders">
                        <Field label="Across">
                          <Slider value={state.values.focalX} onInput={(event) => set("focalX", Number(event.currentTarget.value))} />
                        </Field>
                        <Field label="Down">
                          <Slider value={state.values.focalY} onInput={(event) => set("focalY", Number(event.currentTarget.value))} />
                        </Field>
                      </div>
                      <ul class="cms-crops" aria-label="How crops will look">
                        <For
                          each={[
                            { name: "Square", ratio: "1 / 1" },
                            { name: "Wide", ratio: "16 / 9" },
                            { name: "Tall", ratio: "3 / 4" },
                          ]}
                        >
                          {(crop) => (
                            <li>
                              <img src={src()} alt="" style={{ "aspect-ratio": crop.ratio, "object-position": position() }} />
                              <span class="cms-muted">{crop.name}</span>
                            </li>
                          )}
                        </For>
                      </ul>
                    </>
                  )}
                </Show>
              </div>

              <div class="cms-asset-side">
                <div class="cms-card">
                  <Field label="Alt text" help="Describe the image for people who can't see it. Leave blank if it's purely decorative.">
                    <Input value={state.values.alt} onInput={(event) => set("alt", event.currentTarget.value)} />
                  </Field>
                  <Field label="Credit">
                    <Input value={state.values.credit} onInput={(event) => set("credit", event.currentTarget.value)} />
                  </Field>
                  <Field label="License">
                    <Input value={state.values.license} onInput={(event) => set("license", event.currentTarget.value)} />
                  </Field>
                  <Field label="Folder" help="Type a new name to create a folder.">
                    <Combobox
                      value={state.values.folder}
                      allowCustom
                      placeholder="No folder"
                      options={state.folders.map((folder) => ({ value: folder, label: folder }))}
                      onChange={(folder) => set("folder", folder)}
                    />
                  </Field>
                </div>
                <section class="cms-card" aria-labelledby="cms-asset-used">
                  <h2 class="cms-h3" id="cms-asset-used">
                    Referenced by
                  </h2>
                  <WhereUsed id={asset().id} usage={state.usage} empty="Nothing references this asset." />
                </section>
              </div>
            </div>
          </>
        )}
      </Show>
    </div>
  );
}
