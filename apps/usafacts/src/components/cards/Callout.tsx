import { editable } from "@cms/solid/edit";
import { Show } from "solid-js";
import { Arrow } from "../newsletter/newsletter";
import { publicHref } from "../../links";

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
  const href = () => article()?.path || props.url;
  const own = () => (article()?.title ? undefined : editable("title"));
  return (
    <Show
      when={props.variant === "aside"}
      fallback={
        <a id={props.id} class={["uf-callout", props.class]} href={publicHref(href())} target={props.openInNewWindow ? "_blank" : undefined} rel={props.openInNewWindow ? "noopener" : undefined}>
          <span class="uf-callout-text">
            <Show when={props.preheading}>
              <span class="uf-callout-pre" data-cms-edit={editable("preheading")}>
                {props.preheading}
              </span>
            </Show>
            <span class="uf-callout-title" data-cms-edit={own()}>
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
        </a>
      }
    >
      <aside id={props.id} class={["uf-callout-aside", props.class]}>
        <a href={publicHref(href())} target={props.openInNewWindow ? "_blank" : undefined} rel={props.openInNewWindow ? "noopener" : undefined}>
          <span class="uf-callout-bulb" aria-hidden="true" />
          <span data-cms-edit={own()}>{title()}</span>
          <Arrow />
        </a>
      </aside>
    </Show>
  );
}
