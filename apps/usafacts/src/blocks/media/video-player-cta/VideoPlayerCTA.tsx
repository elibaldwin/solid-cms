import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Icon } from "../../../icons/Icon";

/**
 * The bar that opens a Video Player Modal's video (HOME-1): a still, a video mark and its words, and a close that hides
 * the bar. It works only inside a Video Player Modal, whose script it uses. Its analytics title isn't sent (QUIET-2).
 */
export default function VideoPlayerCTA(props: { buttonText?: string; image?: ImageAsset; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-video-cta", props.class]}>
      <button type="button" class="uf-video-cta-open body-md" data-video-open="">
        <Image class="uf-video-cta-image" asset={props.image} alt="" sizes="6.125rem" />
        <span class="uf-video-cta-label">
          <Icon name="video" />
          <span data-cms-edit={editable("buttonText")}>{props.buttonText}</span>
        </span>
      </button>
      <button type="button" class="uf-video-cta-close" data-video-dismiss="" aria-label="Hide">
        <Icon name="close-22" />
      </button>
    </div>
  );
}
