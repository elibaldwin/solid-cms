import { editable } from "@cms/solid/edit";
import type { ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { Show } from "solid-js";
import { youtubeId } from "../player";
import { VideoStill } from "../video-frame";
import { publicHref } from "../../../shared/links";
import { LayoutGrid } from "../../layout/layout-grid/LayoutGrid";

/**
 * A featured video (HOME-1): its label, the still linking to its page on this site, or else to the video, then its
 * title, description and button. The duration is what the block says: reading it from the video host would be a request
 * before play (QUIET-1).
 */
export default function FeaturedVideo(props: {
  heading?: string;
  youtubeUrlOrId?: string;
  usafactsUrl?: string;
  thumbnail?: ImageAsset;
  duration?: string;
  title?: string;
  description?: RichTextValue;
  showButton?: boolean;
  buttonText?: string;
  buttonUrl?: string;
  bottomPadding?: boolean;
  id?: string;
  class?: string;
}) {
  const destination = () => {
    const id = youtubeId(props.youtubeUrlOrId);
    return props.usafactsUrl?.trim() || (id ? `https://www.youtube.com/watch?v=${id}` : undefined);
  };
  const button = () => props.buttonUrl?.trim() || destination();
  return (
    <LayoutGrid as="section" id={props.id} class="uf-featured-video" data-padded={props.bottomPadding === false ? undefined : ""}>
      {/* The block's stored styles and its measure go on its inner box, where live's attributes are (FID-3). */}
      <div class={["uf-featured-video-inner", props.class]} data-fid-box="">
        <h2 class="uf-featured-video-label display-3" data-cms-edit={editable("heading")}>
          {props.heading?.trim() || "Featured"}
        </h2>
        <div class="uf-featured-video-row">
          <Show when={destination()} fallback={<span class="uf-featured-video-media"><VideoStill image={props.thumbnail} video={props.youtubeUrlOrId} duration={props.duration} /></span>}>
            <a class="uf-featured-video-media" href={publicHref(destination())} aria-label={props.title}>
              <VideoStill image={props.thumbnail} video={props.youtubeUrlOrId} duration={props.duration} />
            </a>
          </Show>
          <div class="uf-featured-video-text">
            <h3 class="uf-featured-video-title display-3" data-cms-edit={editable("title")}>
              {props.title}
            </h3>
            <Show when={props.description}>
              <div class="uf-rich-text uf-featured-video-description body-md" data-cms-edit={editable("description")}>
                <RichText doc={props.description} />
              </div>
            </Show>
            <Show when={props.showButton !== false && button()}>
              <a class="uf-btn cta-text uf-featured-video-button" data-look="black" href={publicHref(button())}>
                <span data-cms-edit={editable("buttonText")}>{props.buttonText?.trim() || "Open episode"}</span>
              </a>
            </Show>
          </div>
        </div>
      </div>
    </LayoutGrid>
  );
}
