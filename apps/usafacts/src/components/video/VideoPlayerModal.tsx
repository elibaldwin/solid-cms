import type { JSX } from "@solidjs/web";
import { Show, createSignal } from "solid-js";
import { youtubeId, youtubePlayer, youtubeThumbnail } from "./player";
import { Icon } from "../../icons/Icon";

/**
 * A video that opens over the page (HOME-1) from the button in it (Video Player CTA), as live (video-player-modal.tsx):
 * a floating modal with the video's splash, title and summary; play shows YouTube's no-cookie player over the whole
 * screen, only once the reader asks for it (QUIET-1, QUIET-3). The button's own close hides it. Autoplay, a muted start
 * and tracking aren't used.
 */
export default function VideoPlayerModal(props: { youtubeId?: string; heading?: string; subheading?: string; children?: JSX.Element; id?: string; class?: string }) {
  const [playing, setPlaying] = createSignal<string>();
  let dialog: HTMLDialogElement | undefined;
  const id = () => youtubeId(props.youtubeId);
  const title = () => props.heading?.trim() || "Video";
  const thumbnail = () => youtubeThumbnail(props.youtubeId);
  // As live, the video opens in a floating modal with its splash; play takes it over the whole screen.
  const open = () => {
    if (id()) dialog?.showModal();
  };
  const play = () => {
    const video = id();
    if (video) setPlaying(youtubePlayer(video));
  };
  return (
    <div
      id={props.id}
      class={["uf-video-modal", props.class]}
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("[data-video-open]")) open();
        const dismiss = target.closest("[data-video-dismiss]");
        if (dismiss) dismiss.closest(".uf-video-cta")?.setAttribute("hidden", "");
      }}
    >
      {props.children}
      <dialog
        ref={(element) => {
          dialog = element;
        }}
        class="uf-video-float"
        aria-label={title()}
        closedby="any"
        onClose={() => setPlaying(undefined)}
      >
        <div class="uf-video-float-card">
        <div class="uf-video-float-head">
          <form method="dialog">
            <button type="submit" class="uf-modal-close" data-look="ring" aria-label="Close">
              <Icon name="close-16" />
            </button>
          </form>
        </div>
        <div class="uf-video-float-body">
          <div class="uf-video-float-screen" data-playing={playing() ? "" : undefined}>
            <Show when={playing()}>
              <button type="button" class="uf-video-float-stop" aria-label="Close video" onClick={() => setPlaying(undefined)}>
                <Icon name="close-16" />
              </button>
            </Show>
            <div class="uf-video-frame">
              <Show
                when={playing()}
                fallback={
                  <button type="button" class="uf-video-start" aria-label={`Play video: ${title()}`} onClick={play}>
                    <Show when={thumbnail()}>{(src) => <img class="uf-video-poster" src={src()} alt="" loading="lazy" onError={(event) => (event.currentTarget.hidden = true)} />}</Show>
                    <span class="uf-video-play" aria-hidden="true">
                      <Icon name="play" />
                    </span>
                  </button>
                }
              >
                <iframe class="uf-video-player" src={playing()} title={title()} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />
              </Show>
            </div>
          </div>
          <Show when={props.heading?.trim() || props.subheading?.trim()}>
            <div class="uf-video-float-text">
              <Show when={props.heading?.trim()}>
                <h2 class="uf-video-float-heading display-3">{props.heading}</h2>
              </Show>
              <Show when={props.subheading?.trim()}>
                <p class="uf-video-float-subheading body-md">{props.subheading}</p>
              </Show>
            </div>
          </Show>
        </div>
        </div>
      </dialog>
    </div>
  );
}
