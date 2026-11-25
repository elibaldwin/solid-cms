import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { Show } from "solid-js";
import { publicHref } from "../../links";
import { Icon } from "../../icons/Icon";

/**
 * A news story that cited USAFacts (HOME-1): the outlet, its headline linking to the story, the quote with what it
 * took from USAFacts highlighted, and a button to the data. Its clicks aren't tracked (QUIET-2).
 */
export default function MediaMentionCard(props: { newsOutletName?: string; newsOutletIcon?: ImageAsset; headline?: string; quote?: RichTextValue; newsArticleUrl?: string; usafactsArticleUrl?: string; ctaButtonText?: string; id?: string; class?: string }) {
  return (
    <div id={props.id} class={["uf-mention", props.class]}>
      <div class="uf-mention-outlet">
        <Show when={props.newsOutletIcon}>
          <Image class="uf-mention-icon" asset={props.newsOutletIcon} alt="" sizes="2rem" />
        </Show>
        <span class="uf-mention-name" data-cms-edit={editable("newsOutletName")}>
          {props.newsOutletName}
        </span>
      </div>
      <div class="uf-mention-story">
        <h3 class="uf-mention-headline">
          <a href={publicHref(props.newsArticleUrl)} target="_blank" rel="noreferrer">
            <span data-cms-edit={editable("headline")}>{props.headline}</span>
            <Icon name="open-external" class="uf-btn-icon" />
          </a>
        </h3>
        <Show when={props.quote}>
          <div class="uf-rich-text uf-mention-quote" data-cms-edit={editable("quote")}>
            <RichText doc={props.quote} />
          </div>
        </Show>
      </div>
      <Show when={props.usafactsArticleUrl}>
        <a class="uf-btn uf-btn-cta uf-mention-cta" data-look="primary" data-size="small" href={publicHref(props.usafactsArticleUrl)} target="_blank" rel="noreferrer">
          <span data-cms-edit={editable("ctaButtonText")}>{props.ctaButtonText?.trim() || "See our data"}</span>
        </a>
      </Show>
    </div>
  );
}
