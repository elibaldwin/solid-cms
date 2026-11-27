import { isEditing } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { createSignal, Show } from "solid-js";
import { youtubeThumbnail } from "./player";
import { publicHref } from "../../links";
import { Icon } from "../../icons/Icon";

interface VideoConfig {
  videoId?: string;
  desktopVideoId?: string;
  videoTitle?: string;
  splashScreen?: { isCustom?: boolean; imageUrl?: string };
  source?: { url?: string; label?: string };
}

const YOUTUBE = /(?:youtube\.com\/(?:watch\?(?:[^&]*&)*v=|embed\/|shorts\/|live\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([\w-]{11})/;
const VIMEO = /vimeo\.com\/(?:video\/)?(\d+)/;

/**
 * The address of the host's own player for a video, started. YouTube's is its no-cookie one and Vimeo's says "do not
 * track": no tracking and nothing else of the host's until the reader asks for it (QUIET-1, QUIET-3).
 */
export function playerUrl(url: string | undefined, config: VideoConfig | undefined): string | undefined {
  const configured = config?.desktopVideoId || config?.videoId;
  const youtube = configured ?? url?.match(YOUTUBE)?.[1];
  if (youtube) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtube)}?autoplay=1&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3`;
  const vimeo = url?.match(VIMEO)?.[1];
  return vimeo ? `https://player.vimeo.com/video/${vimeo}?autoplay=1&dnt=1` : undefined;
}

/**
 * A video (QUIET-3): its thumbnail with a play button, and the host's player only once the reader presses play, in a
 * lightbox or, when the block says so, in place. Annotations, chapters, the playlist and tracking are left out.
 */
export default function AnalyticsVideo(props: { url?: string; title?: string; thumbnail?: ImageAsset; isLightboxHidden?: boolean; videoConfig?: unknown; duration?: string; id?: string; class?: string }) {
  const [playing, setPlaying] = createSignal<string>();
  let lightbox: HTMLDialogElement | undefined;
  const config = () => props.videoConfig as VideoConfig | undefined;
  const src = () => playerUrl(props.url, config());
  const title = () => config()?.videoTitle || props.title?.trim() || "Video";
  const poster = (): ImageAsset | undefined => {
    const splash = config()?.splashScreen;
    if (splash?.isCustom && splash.imageUrl) return { url: splash.imageUrl };
    if (props.thumbnail) return props.thumbnail;
    const youtube = youtubeThumbnail(props.url);
    return youtube ? { url: youtube } : undefined;
  };
  const inline = () => Boolean(props.isLightboxHidden);
  const play = () => {
    const address = src();
    if (!address || isEditing()) return;
    setPlaying(address);
    if (!inline()) lightbox?.showModal();
  };
  const player = () => <iframe class="uf-video-player" src={playing()} title={title()} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />;
  return (
    <div id={props.id} class={["uf-video", props.class]}>
      <div class="uf-video-frame">
        <Show
          when={inline() && playing()}
          fallback={
            <button type="button" class="uf-video-start" aria-label={`Play video: ${title()}`} disabled={!src()} onClick={play}>
              <Show when={poster()} fallback={<span class="uf-video-blank headlines-md">{title()}</span>}>
                {(image) => <Image asset={image()} alt="" class="uf-video-poster" sizes="(min-width: 64rem) 50rem, 100vw" />}
              </Show>
              <span class="uf-video-play" aria-hidden="true">
                <Icon name="play" />
              </span>
              {/* As live's splash screen with showDuration (the video banner): the length on the still. */}
              <Show when={props.duration?.trim()}>
                <span class="uf-video-duration headlines-md">{props.duration}</span>
              </Show>
            </button>
          }
        >
          {player()}
        </Show>
      </div>
      <Show when={!src()}>
        <p class="uf-note body-sm">This video isn't available here.</p>
      </Show>
      <Show when={!inline()}>
        <dialog
          ref={(element) => {
            lightbox = element;
          }}
          class="uf-video-lightbox"
          aria-label={title()}
          onClose={() => setPlaying(undefined)}
          onClick={(event) => {
            if (event.target === lightbox) lightbox.close();
          }}
        >
          <form method="dialog" class="uf-video-close">
            {/* As live's VideoSourceButton: in the open video's head row, opposite the close. */}
            <Show when={config()?.source?.url}>
              {(url) => (
                <a class="uf-btn uf-video-source" data-look="dark-grey" href={publicHref(url())} target="_blank" rel="noopener noreferrer">
                  <span class="uf-video-source-label">{config()?.source?.label || "Transcript & sources"}</span>
                  <Icon name="arrow-right-16" class="uf-btn-icon" />
                </a>
              )}
            </Show>
            <button type="submit" aria-label="Close video">
              <Icon name="close-16" />
            </button>
          </form>
          <div class="uf-video-stage">
            <div class="uf-video-screen">
              <Show when={playing()}>{player()}</Show>
            </div>
          </div>
        </dialog>
      </Show>
    </div>
  );
}
