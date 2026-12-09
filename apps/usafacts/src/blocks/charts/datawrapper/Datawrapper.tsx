import { createEffect, createSignal } from "solid-js";
import { skeletonHeights } from "../flourish";
import { ChartLoad } from "../ChartLoad";
import { datawrapperAddress, readDatawrapper } from "../embeds";
import { datawrapperHeight, startFrame } from "../frame";
import { datawrapperFrames } from "../../../shared/hosts";

/**
 * A Datawrapper chart (CHART-5): its id is read out of the stored embed code, which itself never runs, and the chart's
 * own page is framed from Datawrapper's host with the page (SLIDE-2), taking the height the chart says it needs. Until
 * then its box holds the height the code gives, else live's defaults, with a skeleton in it (CLOAD-1); one that doesn't
 * answer says so (CLOAD-3); without script, the image the code names (CLOAD-4).
 */
export default function Datawrapper(props: { embedScript?: string; hideHeaderFooter?: boolean; hideLogo?: boolean; inCard?: boolean; id?: string; class?: string }) {
  const chart = () => readDatawrapper(props.embedScript);
  // Framed only when the hosts Datawrapper's frame asks are allowed (src/shared/hosts.ts).
  const address = () => (datawrapperFrames ? datawrapperAddress(chart().id, { plain: props.hideHeaderFooter, hideLogo: props.hideLogo }) : undefined);
  const height = () => (chart().height ? String(chart().height) : undefined);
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
      return startFrame(root, frame, src, datawrapperHeight, true);
    },
  );
  return (
    <div
      ref={root}
      id={props.id}
      class={["uf-embed", "uf-chart-box", props.class]}
      data-kind="datawrapper"
      style={{ ...skeletonHeights({ mobile: height(), tablet: height(), desktop: height() }), "--uf-embed-height": height() ? `${height()}px` : undefined }}
    >
      {address() ? <iframe ref={frame} class="uf-embed-frame" title={chart().alt || "Chart"} scrolling="no" /> : undefined}
      <ChartLoad retry={props.inCard ? undefined : () => setAttempt((count) => count + 1)} noscript={chart().image ? <img class="uf-chart-image" src={chart().image} alt={chart().alt ?? ""} loading="lazy" /> : undefined} />
    </div>
  );
}
