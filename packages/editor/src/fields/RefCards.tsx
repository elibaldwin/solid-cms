import { FRAGMENT_TYPE, type Block, type RefPreview } from "@cms/core";
import { PREVIEW_BRIDGE, PREVIEW_READY, type PreviewBridge } from "@cms/solid";
import { createEffect, createSignal, onSettled } from "solid-js";
import type { EditorApi, EntrySummary } from "../api";
import { useEnv } from "../shell/env";

/**
 * A reference's candidates drawn by the component that will draw the chosen one (FIELD-5), in the site's preview at
 * the picker's width. Clicking a card chooses it.
 */
export function RefCards(props: { api: EditorApi; preview: RefPreview; entries: EntrySummary[]; label: string; onPick: (id: string) => void }) {
  const env = useEnv();
  let frame: HTMLIFrameElement | undefined;
  const [bridge, setBridge] = createSignal<PreviewBridge | null>(null);
  const take = () => {
    const found = (frame?.contentWindow as unknown as Record<string, PreviewBridge | undefined> | null)?.[PREVIEW_BRIDGE];
    if (found) setBridge(() => found);
  };
  const onMessage = (event: MessageEvent) => {
    if (event.source === frame?.contentWindow && event.data === PREVIEW_READY) take();
  };
  onSettled(() => {
    window.addEventListener("message", onMessage);
    take();
    return () => window.removeEventListener("message", onMessage);
  });
  const blocks = (): Block[] => props.entries.map((entry, index) => ({ id: `card-${index}`, type: props.preview.component, props: { [props.preview.prop]: entry.id } }));
  createEffect(
    () => ({ ready: bridge(), blocks: blocks(), ids: props.entries.map((entry) => entry.id), label: props.label, api: props.api, onPick: props.onPick }),
    ({ ready, blocks: cards, ids, label, api, onPick }) => {
      if (!ready) return;
      const fields = { name: label, blocks: cards };
      void api.resolveContent(FRAGMENT_TYPE, fields).then((content) => ready.load({ type: FRAGMENT_TYPE, fields, blocks: cards }, content.resolved, content.fragments));
      const stop = ready.on((event) => {
        if (event.type !== "select" || !event.block) return;
        const id = ids[Number(event.block.replace("card-", ""))];
        if (id) onPick(id);
      });
      return stop;
    },
  );
  return <iframe ref={(element) => (frame = element)} class="cms-ref-cards" src={env.previewUrl} title={`${props.label}, as they will be drawn`} onLoad={take} />;
}
