import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { RichText, type RichTextValue } from "@cms/solid/richtext";
import { For, Show } from "solid-js";
import { publicHref } from "../../shared/links";
import { Icon } from "../../icons/Icon";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

interface Link {
  linkText?: string;
  linkUrl?: string;
  openInNewWindow?: boolean;
}

/**
 * A photo across the page with a white card over it (HOME-1): the logo, the title, the description and its links,
 * centred, or to the left under a magenta stripe. A jump link goes to the section it names. The HTML snippet a banner
 * may carry (an embedded form) isn't run: stored code runs only from the hosts the site allows (QUIET-2).
 */
export default function PhotoBanner(props: { title?: RichTextValue; description?: string; image?: ImageAsset; variant?: string; priorityLoading?: boolean; links?: Link[]; showJumpLink?: boolean; jumpLinkText?: string; jumpLinkAnchorId?: string; id?: string; class?: string }) {
  const stripe = () => props.variant === "stripe";
  const jump = () => {
    const text = props.jumpLinkText?.trim();
    const anchor = props.jumpLinkAnchorId?.trim();
    return props.showJumpLink && text && anchor ? { text, anchor } : undefined;
  };
  const links = () => (props.links ?? []).filter((link) => link.linkText && link.linkUrl);
  return (
    <LayoutGrid as="section" id={props.id} class={["uf-photo-banner", props.class]} data-variant={stripe() ? "stripe" : "center"}>
    <Image class="uf-photo-banner-image" asset={props.image} alt="" loading={props.priorityLoading ? "eager" : "lazy"} />
      <div class="uf-photo-banner-card">
        <Icon name="usafacts-logo" class="uf-photo-banner-logo" />
        <h1 class={stripe() ? "uf-photo-banner-title display-2" : "uf-photo-banner-title display-1"} data-cms-edit={editable("title")}>
          <RichText doc={props.title} />
        </h1>
        <Show when={props.description?.trim()}>
          <p class="uf-photo-banner-description body-lg" data-cms-edit={editable("description")}>
            {props.description}
          </p>
        </Show>
        <Show when={jump()}>
          {(link) => (
            <a class="uf-btn cta-text uf-photo-banner-jump" data-look="outline" href={`#${link().anchor}`}>
              {link().text}
              <Icon name="arrow-down-full" class="uf-btn-icon" />
            </a>
          )}
        </Show>
        <Show when={links().length > 0}>
          <ul class="uf-photo-banner-links">
            <For each={links()}>
              {(link) => (
                <li>
                  <a href={publicHref(link.linkUrl)} target={link.openInNewWindow ? "_blank" : undefined} rel={link.openInNewWindow ? "noreferrer" : undefined}>
                    {link.linkText}
                  </a>
                  <Icon name="arrow-right-full" class="uf-btn-icon" />
                </li>
              )}
            </For>
          </ul>
        </Show>
      </div>
    </LayoutGrid>
  );
}
