import { Show } from "solid-js";
import { EMBED_PROVIDERS, embedSrc } from "../embed";
import { vars } from "../vars";

const players = EMBED_PROVIDERS.filter((provider) => provider.video);

/** A video file from the asset library, or a video on a site that can be framed. */
export default function Video(props: { file?: { url: string; mime?: string }; url?: string; title?: string; poster?: { url: string }; shape?: string; class?: string; id?: string }) {
  const framed = () => (props.file ? null : embedSrc(props.url, players));
  return (
    <div id={props.id} class={["cms-video", props.class]} style={vars({ "--cms-ratio": props.shape?.replace(":", " / ") })}>
      <Show when={props.file}>
        {(file) => (
          <video controls preload="metadata" poster={props.poster?.url} aria-label={props.title}>
            <source src={file().url} type={file().mime} />
          </video>
        )}
      </Show>
      <Show when={framed()}>{(found) => <iframe src={found().src} title={props.title || `${found().provider} video`} loading="lazy" allow="fullscreen; picture-in-picture; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" />}</Show>
    </div>
  );
}
