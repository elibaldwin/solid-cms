import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { Show } from "solid-js";
import { publicHref } from "../../../shared/links";
import { Icon } from "../../../icons/Icon";

/**
 * A news story that cited USAFacts (HOME-1): the outlet, its headline linking to the story, the quote with what it
 * took from USAFacts highlighted, and a button to the data. Its clicks aren't tracked (QUIET-2).
 */
export default function MediaMentionCard(props: { newsOutletName?: string; newsOutletIcon?: ImageAsset; headline?: string; quote?: RichTextValue; newsArticleUrl?: string; usafactsArticleUrl?: string; ctaButtonText?: string; id?: string; class?: string }) {
  const split = () => {
    const words = (props.headline ?? "").trim().split(/\s+/);
    return { leading: words.slice(0, -1).join(" "), last: words.at(-1) ?? "" };
  };
  return (
    <div id={props.id} class={["uf-mention", props.class]}>
      <div class="uf-mention-outlet">
        <Show when={props.newsOutletIcon}>
          <span class="uf-mention-logo">
            <Image class="uf-mention-icon" asset={props.newsOutletIcon} alt="" sizes="2rem" />
          </span>
        </Show>
        <span class="uf-mention-name eyebrow" data-cms-edit={editable("newsOutletName")}>
          {props.newsOutletName}
        </span>
      </div>
      <div class="uf-mention-story">
        <h3 class="uf-mention-headline display-4">
          <a href={publicHref(props.newsArticleUrl)} target="_blank" rel="noreferrer">
            {/* As live's: the last word keeps the arrow beside it, on its line. */}
            <span data-cms-edit={editable("headline")}>{split().leading}</span>{" "}
            <span class="uf-mention-last">
              <span>{split().last}</span>
              <Icon name="open-external" class="uf-btn-icon" />
            </span>
          </a>
        </h3>
        <Show when={props.quote}>
          <div class="uf-rich-text uf-mention-quote" data-cms-edit={editable("quote")}>
            <RichText doc={props.quote} />
          </div>
        </Show>
      </div>
      <Show when={props.usafactsArticleUrl}>
        <a class="uf-btn cta-text uf-mention-cta" data-look="primary" data-size="small" href={publicHref(props.usafactsArticleUrl)} target="_blank" rel="noreferrer">
          <span data-cms-edit={editable("ctaButtonText")}>{props.ctaButtonText?.trim() || "See our data"}</span>
        </a>
      </Show>
    </div>
  );
}
