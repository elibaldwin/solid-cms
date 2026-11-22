import { createEffect, NoHydration, Show } from "solid-js";
import { flourishHeldBack } from "../../hosts";
import { Image } from "@cms/solid/image";
import { useChart } from "../answer/chart";
import { skeletonHeights, type SkeletonHeight } from "../answer/flourish";
import { flourishAddress } from "./embeds";
import { flourishHeight, startFrame } from "./frame";

/**
 * A Flourish visualisation or story through Flourish's public embed (CHART-6), which needs no key: framed as it nears the
 * viewport, in the box the content declares, then at the height the chart says it needs. Without script, or when it
 * doesn't answer, the wrapper's image, else a line saying it isn't available. `started` frames it at once and doesn't
 * follow its height, for a part of the page that isn't an island (the viz lab's banner).
 */
export default function FlourishFrame(props: { flourishId?: unknown; type?: unknown; skeletonHeight?: SkeletonHeight; title?: string; started?: boolean; id?: string; class?: string }) {
  const chart = useChart();
  // A chart whose template asks a host off the list isn't framed (src/hosts.ts): its fallback shows.
  const address = () => (flourishHeldBack.has(String(props.flourishId ?? "")) ? undefined : flourishAddress(props.flourishId, props.type));
  let root: HTMLDivElement | undefined;
  let frame: HTMLIFrameElement | undefined;
  createEffect(address, (src) => {
    if (!src || !root || !frame || root.dataset.state === "drawn") return;
    return startFrame(root, frame, src, flourishHeight, false);
  });
  return (
    <div ref={root} id={props.id} class={["uf-embed", props.class]} data-kind="flourish" data-state={props.started ? "drawn" : undefined} style={skeletonHeights(props.skeletonHeight)}>
      <Show when={address()}>
        <iframe ref={frame} class="uf-embed-frame" title={props.title || chart.title || "Chart"} src={props.started ? address() : undefined} scrolling="no" />
      </Show>
      <NoHydration>
        <div class="uf-embed-fallback">
          <Show when={chart.image?.url} fallback={<p class="uf-note">This chart isn't available here.</p>}>
            <Image asset={chart.image} alt={chart.title ?? ""} class="uf-chart-image" />
          </Show>
        </div>
      </NoHydration>
    </div>
  );
}
