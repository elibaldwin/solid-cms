import { editable, isEditing } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";

interface Card {
  id: string;
  title?: string;
  path?: string;
  articleCardImage?: ImageAsset;
}

/**
 * "Keep exploring" (REL-1): pages in this page's category, then in its secondary one, newest first, from the query in
 * the page's statement. The live site ranks them by meaning with a search service; this is a stand-in for that.
 */
export default function RelatedPages(props: { titleText?: string; pages?: { items?: readonly unknown[] }; id?: string; class?: string }) {
  const cards = () => ((props.pages?.items ?? []) as Card[]).filter((card) => card.title && card.path);
  const title = () => props.titleText || "Keep exploring";
  return (
    <Show when={cards().length > 0 || isEditing()}>
      <section id={props.id} class={["uf-related", props.class]} aria-label={title()}>
        <h2 class="uf-related-title" data-cms-edit={editable("titleText")}>
          {title()}
        </h2>
        <Show when={cards().length === 0}>
          <p class="uf-note">No pages share this page's categories yet.</p>
        </Show>
        <ul class="uf-cards">
          <For each={cards()}>
            {(card) => (
              <li>
                <a class="uf-card" href={card.path}>
                  <span class="uf-card-thumb" aria-hidden="true">
                    <Show when={card.articleCardImage?.url} fallback={<span class="uf-card-mark">USAFacts</span>}>
                      <Image asset={card.articleCardImage} alt="" ratio="1:1" sizes="6.25rem" class="uf-card-image" />
                    </Show>
                  </span>
                  <span class="uf-card-title">{card.title}</span>
                </a>
              </li>
            )}
          </For>
        </ul>
      </section>
    </Show>
  );
}
