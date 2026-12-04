import { editable } from "@cms/solid/edit";
import { Show } from "solid-js";
import { listingDate } from "../page-cards";
import { publicHref } from "../../../shared/links";
import { Icon } from "../../../icons/Icon";

/**
 * One page in a list, by hand: a hairline above, its title, its subtitle in two lines at most and its date when it has
 * one, with an arrow that shows on hover from lg. Clicks aren't tracked (QUIET-2).
 */
export default function ArticleListing(props: { title?: string; subtitle?: string; date?: string; url?: string; openLinkInNewTab?: boolean; id?: string; class?: string }) {
  return (
    <a
      id={props.id}
      class={["uf-listing", props.class]}
      href={publicHref(props.url || undefined)}
      target={props.openLinkInNewTab ? "_blank" : undefined}
      rel={props.openLinkInNewTab ? "noopener" : undefined}
    >
      <div class="uf-listing-text">
        <h3 class="uf-listing-title" data-cms-edit={editable("title")}>
          {props.title}
        </h3>
        <Show when={props.subtitle?.trim()}>
          <p class="uf-listing-subtitle body-md" data-cms-edit={editable("subtitle")}>
            {props.subtitle}
          </p>
        </Show>
        <Show when={listingDate(props.date)}>{(date) => <p class="uf-listing-date body-sm">{date()}</p>}</Show>
      </div>
      <span class="uf-listing-arrow" aria-hidden="true">
        <Icon name="arrow-right-16" class="uf-btn-icon" />
      </span>
    </a>
  );
}
