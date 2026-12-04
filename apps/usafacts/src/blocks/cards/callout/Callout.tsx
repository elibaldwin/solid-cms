import { editable } from "@cms/solid/edit";
import { Show } from "solid-js";
import { Arrow } from "../../../components/newsletter/newsletter";
import { Icon } from "../../../icons/Icon";
import { publicHref } from "../../../shared/links";

/**
 * A callout to another page (REL-3): the article it references, when it has one, gives its title and address in place
 * of the block's own. As an aside, the title alone with a light bulb.
 */
export default function Callout(props: {
  variant?: string;
  title?: string;
  preheading?: string;
  description?: string;
  articlePage?: unknown;
  url?: string;
  openInNewWindow?: boolean;
  button?: boolean;
  id?: string;
  class?: string;
}) {
  const article = () => props.articlePage as { title?: string; path?: string } | undefined;
  const title = () => article()?.title || props.title;
  const split = () => {
    const words = (title() ?? "").trim().split(/\s+/);
    return { leading: words.slice(0, -1).join(" "), last: words.at(-1) ?? "" };
  };
  const href = () => article()?.path || props.url;
  const own = () => (article()?.title ? undefined : editable("title"));
  return (
    <Show
      when={props.variant === "aside"}
      fallback={
        <a id={props.id} class={["uf-callout", props.class]} href={publicHref(href())} target={props.openInNewWindow ? "_blank" : undefined} rel={props.openInNewWindow ? "noopener" : undefined}>
          {/* As live's: the link holds the grey box, which takes the hover's ground. */}
          <span class="uf-callout-box">
          <span class="uf-callout-text">
            <Show when={props.preheading}>
              <span class="uf-callout-pre eyebrow" data-cms-edit={editable("preheading")}>
                {props.preheading}
              </span>
            </Show>
            <span class="uf-callout-title display-3" data-cms-edit={own()}>
              {title()}
            </span>
            <Show when={props.description}>
              <span class="uf-callout-description" data-cms-edit={editable("description")}>
                {props.description}
              </span>
            </Show>
            <Show when={props.button !== false}>
              <span class="uf-callout-more">Read more</span>
            </Show>
          </span>
          <Show when={props.button !== false}>
            <span class="uf-round-arrow" aria-hidden="true">
              <Arrow />
            </span>
          </Show>
          </span>
        </a>
      }
    >
      <aside id={props.id} class={["uf-callout-aside", props.class]}>
        <a href={publicHref(href())} target={props.openInNewWindow ? "_blank" : undefined} rel={props.openInNewWindow ? "noopener" : undefined}>
          {/* As live's: the whole title at md with its arrow apart; on a phone and from lg, inline after the bulb, its last
              word kept with the arrow. */}
          <span class="uf-callout-aside-whole headlines-md">
            <Bulb />
            <span data-cms-edit={own()}>{title()}</span>
          </span>
          <span class="uf-callout-aside-inline headlines-md">
            <Bulb />
            <span>{split().leading} </span>
            <span class="uf-callout-aside-last">
              <span>{split().last}</span>
              <Icon name="arrow-right-full" class="uf-callout-aside-arrow" />
            </span>
          </span>
          <Icon name="arrow-right-full" class="uf-callout-aside-arrow uf-callout-aside-side" />
        </a>
      </aside>
    </Show>
  );
}

/** The aside's light bulb, in its yellow ring, as live's InlineLightbulbIcon. */
export function Bulb() {
  return (
    <span class="uf-callout-bulb" aria-hidden="true">
      <Icon name="lightbulb" />
    </span>
  );
}
