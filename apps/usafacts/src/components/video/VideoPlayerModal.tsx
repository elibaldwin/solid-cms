import type { JSX } from "@solidjs/web";
import { Show, createSignal } from "solid-js";
import { youtubeId, youtubePlayer } from "./player";

/**
 * A video that opens over the page (HOME-1) from the button in it (Video Player CTA): YouTube's no-cookie player, only
 * once the reader asks for it (QUIET-1, QUIET-3), with the video's title and summary under it. The button's own close
 * hides it. Autoplay, a muted start and tracking aren't used.
 */
export default function VideoPlayerModal(props: { youtubeId?: string; heading?: string; subheading?: string; children?: JSX.Element; id?: string; class?: string }) {
  const [playing, setPlaying] = createSignal<string>();
  let dialog: HTMLDialogElement | undefined;
  const id = () => youtubeId(props.youtubeId);
  const open = () => {
    const video = id();
    if (!video) return;
    setPlaying(youtubePlayer(video));
    dialog?.showModal();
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
        class="uf-video-lightbox uf-video-modal-dialog"
        aria-label={props.heading?.trim() || "Video"}
        onClose={() => setPlaying(undefined)}
        onClick={(event) => {
          if (event.target === dialog) dialog.close();
        }}
      >
        <form method="dialog" class="uf-video-close">
          <button type="submit" aria-label="Close video">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 3l10 10M13 3 3 13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
            </svg>
          </button>
        </form>
        <div class="uf-video-frame">
          <Show when={playing()}>
            <iframe class="uf-video-player" src={playing()} title={props.heading?.trim() || "Video"} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" />
          </Show>
        </div>
        <Show when={props.heading?.trim() || props.subheading?.trim()}>
          <div class="uf-video-modal-text">
            <Show when={props.heading?.trim()}>
              <p class="uf-video-modal-heading">{props.heading}</p>
            </Show>
            <Show when={props.subheading?.trim()}>
              <p class="uf-video-modal-subheading">{props.subheading}</p>
            </Show>
          </div>
        </Show>
      </dialog>
    </div>
  );
}
