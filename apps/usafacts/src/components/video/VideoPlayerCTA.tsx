import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";

/**
 * The bar that opens a Video Player Modal's video (HOME-1): a still, a video mark and its words, and a close that hides
 * the bar. It works only inside a Video Player Modal, whose script it uses. Its analytics title isn't sent (QUIET-2).
 */
export default function VideoPlayerCTA(props: { buttonText?: string; image?: ImageAsset; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-video-cta", props.class]}>
      <button type="button" class="uf-video-cta-open" data-video-open="">
        <Image class="uf-video-cta-image" asset={props.image} alt="" sizes="6.125rem" />
        <span class="uf-video-cta-label">
          <svg viewBox="0 0 22 22" aria-hidden="true">
            <rect x="2" y="5" width="13" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.5" />
            <path d="M15 9.5l5-3v9l-5-3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
          </svg>
          <span data-cms-edit={editable("buttonText")}>{props.buttonText}</span>
        </span>
      </button>
      <button type="button" class="uf-video-cta-close" data-video-dismiss="" aria-label="Hide">
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 3l10 10M13 3 3 13" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  );
}
