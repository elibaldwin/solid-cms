import { Image } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { articleCount, imageOf } from "../../shared/anchor";
import { Icon } from "../../icons/Icon";

export interface GuideLink {
  title?: string;
  path?: string;
  cardImage?: unknown;
  answerBlocks?: number;
}

/**
 * Guides as cards: the guide's image, its title and how many articles it holds, each a link. The answer page's
 * "Appears in" and a guide's "Explore other guides" both draw it, as on the live site.
 */
export default function GuidesList(props: { heading: string; guides: readonly GuideLink[]; class?: string; mark?: Record<string, string> }) {
  const guides = () => props.guides.filter((guide) => guide.title && guide.path);
  return (
    <Show when={guides().length > 0}>
      <nav class={["uf-guides", props.class]} aria-label={props.heading} {...props.mark}>
        <h2 class="uf-guides-heading display-2">{props.heading}</h2>
        <ul>
          <For each={guides()}>
            {(guide) => (
              <li>
                <a class="uf-guide-card uf-list-link" href={guide.path}>
                  <span class="uf-guide-card-main">
                  <span class="uf-guide-card-image">
                    <Image asset={imageOf(guide.cardImage)} alt="" ratio="5:4" sizes="(min-width: 768px) 14rem, 11rem" />
                  </span>
                  <span class="uf-guide-card-text">
                    <span class="uf-guide-card-pre badge-text">A data-driven guide to</span>
                    <h3 class="uf-guide-card-title display-3">{guide.title}</h3>
                    <Show when={articleCount(guide.answerBlocks)}>{(count) => <span class="uf-count body-xs">{count()}</span>}</Show>
                  </span>
                  </span>
                  <Icon name="arrow-right-64" class="uf-guide-card-arrow" />
                </a>
              </li>
            )}
          </For>
        </ul>
      </nav>
    </Show>
  );
}
