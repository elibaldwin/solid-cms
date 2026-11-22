import { Image } from "@cms/solid/image";
import { For, Show } from "solid-js";
import { articleCount, imageOf } from "./anchor";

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
export default function GuidesList(props: { heading: string; guides: readonly GuideLink[]; class?: string }) {
  const guides = () => props.guides.filter((guide) => guide.title && guide.path);
  return (
    <Show when={guides().length > 0}>
      <nav class={["uf-guides", props.class]} aria-label={props.heading}>
        <h2 class="uf-guides-heading">{props.heading}</h2>
        <ul>
          <For each={guides()}>
            {(guide) => (
              <li>
                <a class="uf-guide-card" href={guide.path}>
                  <span class="uf-guide-card-image">
                    <Image asset={imageOf(guide.cardImage)} alt="" ratio="5:4" sizes="(min-width: 768px) 14rem, 11rem" />
                  </span>
                  <span class="uf-guide-card-text">
                    <span class="uf-guide-card-pre">A data-driven guide to</span>
                    <h3 class="uf-guide-card-title">{guide.title}</h3>
                    <Show when={articleCount(guide.answerBlocks)}>{(count) => <span class="uf-count">{count()}</span>}</Show>
                  </span>
                  <svg class="uf-guide-card-arrow" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 12h17M14 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </a>
              </li>
            )}
          </For>
        </ul>
      </nav>
    </Show>
  );
}
