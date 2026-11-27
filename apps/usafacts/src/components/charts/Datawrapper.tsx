import { createEffect, NoHydration, Show } from "solid-js";
import { datawrapperAddress, readDatawrapper } from "./embeds";
import { datawrapperHeight, startFrame } from "./frame";
import { datawrapperFrames } from "../../hosts";

/**
 * A Datawrapper chart (CHART-5): its id is read out of the stored embed code, which itself never runs, and the chart's
 * own page is framed from Datawrapper's host as it nears the viewport, taking the height the chart says it needs.
 * Without script, or when the chart doesn't answer, the image the code names is shown.
 */
export default function Datawrapper(props: { embedScript?: string; hideHeaderFooter?: boolean; hideLogo?: boolean; id?: string; class?: string }) {
  const chart = () => readDatawrapper(props.embedScript);
  // Framed only when the hosts Datawrapper's frame asks are allowed (src/hosts.ts); otherwise its image.
  const address = () => (datawrapperFrames ? datawrapperAddress(chart().id, { plain: props.hideHeaderFooter, hideLogo: props.hideLogo }) : undefined);
  let root: HTMLDivElement | undefined;
  let frame: HTMLIFrameElement | undefined;
  createEffect(address, (src) => {
    if (!src || !root || !frame) return;
    return startFrame(root, frame, src, datawrapperHeight, true);
  });
  return (
    <div ref={root} id={props.id} class={["uf-embed", props.class]} data-kind="datawrapper" style={{ "--uf-embed-height": chart().height ? `${chart().height}px` : undefined }}>
      <Show when={address()}>
        <iframe ref={frame} class="uf-embed-frame" title={chart().alt || "Chart"} scrolling="no" />
      </Show>
      <NoHydration>
        <div class="uf-embed-fallback">
          <Show when={chart().image} fallback={<p class="uf-note body-sm">This chart isn't available here.</p>}>
            {(src) => <img class="uf-chart-image" src={src()} alt={chart().alt ?? ""} loading="lazy" />}
          </Show>
        </div>
      </NoHydration>
    </div>
  );
}
