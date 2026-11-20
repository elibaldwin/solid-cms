import { safeHref } from "@cms/core/richtext";
import { Show } from "solid-js";
import { embedSrc } from "../embed";
import { vars } from "../vars";

/**
 * Another site's page in a frame, for the sites that are meant to be framed (video, maps, audio).
 * Any other address is shown as a link to it.
 */
export default function Embed(props: { url: string; title?: string; shape?: string; class?: string; id?: string }) {
  const framed = () => embedSrc(props.url);
  const link = () => (props.url && safeHref(props.url) ? props.url : undefined);
  return (
    <Show
      when={framed()}
      fallback={
        <Show when={link()}>
          <a id={props.id} class={props.class} href={link()} rel="noopener">
            {props.title || props.url}
          </a>
        </Show>
      }
    >
      {(found) => (
        <div id={props.id} class={["cms-embed", props.class]} style={vars({ "--cms-ratio": props.shape?.replace(":", " / ") })}>
          <iframe
            src={found().src}
            title={props.title || `${found().provider} embed`}
            loading="lazy"
            allow="fullscreen; picture-in-picture; encrypted-media"
            referrerpolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
          />
        </div>
      )}
    </Show>
  );
}
