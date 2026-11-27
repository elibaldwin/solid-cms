import { Button, Dialog, Icon, IconButton } from "@cms/ui";
import { FileText, X } from "@cms/ui/icons";
import { Loading, Show, createMemo, createSignal } from "solid-js";
import type { AssetRow, EditorApi } from "../../api";
import { AssetBrowser, type AssetScope } from "./AssetBrowser";
import { assetFacts, assetName, thumbnail } from "./model";
import { UNFILED } from "./place";

/** The library in a dialog, to choose one asset from. A file uploaded there is chosen at once. */
export function AssetDialog(props: { api: EditorApi; open: boolean; accept?: string; selected?: string; start?: string | undefined; scope?: AssetScope | undefined; onClose: () => void; onClosed?: () => void; onPick: (asset: AssetRow) => void }) {
  const picked = (asset: AssetRow) => {
    props.onPick(asset);
    props.onClose();
  };
  const uploaded = async (ids: string[]) => {
    if (ids.length !== 1) return;
    const loaded = await props.api.loadAsset(ids[0]!);
    if (loaded) picked(loaded.asset);
  };
  return (
    <Dialog open={props.open} onClose={() => props.onClose()} onClosed={() => props.onClosed?.()} title="Choose an asset" size="lg">
      <AssetBrowser api={props.api} accept={props.accept} action="Choose" selected={props.selected} start={props.start} scope={props.scope} pageSize={12} onPick={picked} onUploaded={(ids) => void uploaded(ids)} />
    </Dialog>
  );
}

/** The input for an asset field: what is chosen, with a way to change or clear it. */
export function AssetPicker(props: { api: EditorApi; label: string; value: string | undefined; accept?: string; scope?: AssetScope | undefined; onChange: (id: string | undefined) => void }) {
  const [open, setOpen] = createSignal(false);
  const chosen = createMemo(() => (props.value ? props.api.loadAsset(props.value) : null));
  return (
    <div class="cms-ref" role="group" aria-label={props.label}>
      <Loading fallback={<p class="cms-muted">Loading…</p>}>
        <Show when={props.value} fallback={<p class="cms-ref-none cms-muted">Nothing chosen</p>}>
          <div class="cms-ref-item cms-asset-chosen">
            <Show when={chosen()?.asset} fallback={<span class="cms-ref-label">Unknown asset</span>}>
              {(asset) => (
                <>
                  <Show when={thumbnail(asset())} fallback={<Icon icon={FileText} />}>
                    {(src) => <img class="cms-ref-thumb" src={src()} alt="" />}
                  </Show>
                  <span class="cms-ref-text">
                    <span class="cms-ref-label">{assetName(asset())}</span>
                    <span class="cms-ref-detail">{assetFacts(asset())}</span>
                  </span>
                </>
              )}
            </Show>
            <span class="cms-ref-actions">
              <IconButton icon={X} size="sm" label={`Remove ${chosen()?.asset ? assetName(chosen()!.asset) : "asset"}`} onClick={() => props.onChange(undefined)} />
            </span>
          </div>
        </Show>
        <Button size="sm" onClick={() => setOpen(true)}>
          {props.value ? "Change…" : "Choose…"}
        </Button>
        {/* It opens in the folder of the one chosen (ASSET-7). */}
        <AssetDialog api={props.api} open={open()} accept={props.accept} selected={props.value} start={chosen()?.asset ? chosen()!.asset.folder || UNFILED : undefined} scope={props.scope} onClose={() => setOpen(false)} onPick={(asset) => props.onChange(asset.id)} />
      </Loading>
    </div>
  );
}
