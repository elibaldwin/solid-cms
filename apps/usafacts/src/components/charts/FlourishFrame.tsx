import { createEffect, createSignal } from "solid-js";
import { Image } from "@cms/solid/image";
import { useChart } from "../answer/chart";
import { skeletonHeights, type SkeletonHeight } from "../answer/flourish";
import { ChartLoad } from "./ChartLoad";
import { flourishAddress } from "./embeds";
import { flourishHeight, startFrame } from "./frame";

/**
 * A Flourish visualisation or story through Flourish's public embed (CHART-6), which needs no key: framed as it nears the
 * viewport, in the box the content declares with a skeleton in it (LOAD-1), then at the height the chart says it needs.
 * One that doesn't answer says so, with a way to try again (LOAD-3); without script, the wrapper's image (LOAD-4).
 * `started` frames it at once and doesn't follow its height, for a part of the page that isn't an island (the viz lab's
 * banner).
 */
export default function FlourishFrame(props: { flourishId?: unknown; type?: unknown; skeletonHeight?: SkeletonHeight; title?: string; started?: boolean; inCard?: boolean; id?: string; class?: string }) {
  const chart = useChart();
  const address = () => flourishAddress(props.flourishId, props.type);
  const [attempt, setAttempt] = createSignal(0);
  let root: HTMLDivElement | undefined;
  let frame: HTMLIFrameElement | undefined;
  createEffect(
    () => [address(), attempt()] as const,
    ([src]) => {
      if (!root) return;
      if (!src || !frame) {
        root.dataset.state = "failed";
        root.dataset.retry = "no";
        return;
      }
      if (root.dataset.state === "drawn") return;
      return startFrame(root, frame, src, flourishHeight, false);
    },
  );
  return (
    <div ref={root} id={props.id} class={["uf-embed", "uf-chart-box", props.class]} data-kind="flourish" data-state={props.started ? "drawn" : undefined} style={skeletonHeights(props.skeletonHeight)}>
      {address() ? <iframe ref={frame} class="uf-embed-frame" title={props.title || chart.title || "Chart"} src={props.started ? address() : undefined} scrolling="no" /> : undefined}
      <ChartLoad retry={props.inCard ? undefined : () => setAttempt((count) => count + 1)} noscript={chart.image?.url ? <Image asset={chart.image} alt={chart.title ?? ""} class="uf-chart-image" /> : undefined} />
    </div>
  );
}
