import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { youtubeThumbnail } from "./player";

/** A video's still: its own thumbnail when it has one, else YouTube's for its video, else a dark frame with a play mark. */
export function VideoStill(props: { image?: ImageAsset; video?: string; duration?: string; sizes?: string; dim?: boolean }) {
  return (
    <span class="uf-video-still" data-dim={props.dim ? "" : undefined}>
      <Show
        when={props.image}
        fallback={
          <Show
            when={youtubeThumbnail(props.video)}
            fallback={
              <span class="uf-video-still-blank" aria-hidden="true">
                <svg viewBox="0 0 20 20">
                  <path d="M6 4l10 6-10 6z" fill="currentColor" />
                </svg>
              </span>
            }
          >
            {(src) => <img class="uf-video-still-image" src={src()} alt="" loading="lazy" decoding="async" />}
          </Show>
        }
      >
        <Image class="uf-video-still-image" asset={props.image} alt="" sizes={props.sizes ?? "(min-width: 64rem) 25rem, 90vw"} />
      </Show>
      <Show when={props.duration?.trim()}>
        <span class="uf-video-duration">{props.duration}</span>
      </Show>
    </span>
  );
}
