import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { For, Show } from "solid-js";

/** Collections as tiles with their photos. */
export default function CollectionLinks(props: { heading?: string; collections?: { title: string; path: string; hero?: ImageAsset }[]; class?: string; id?: string }) {
  return (
    <section id={props.id} class={["fern-collections", props.class]}>
      <Show when={props.heading}>
        <h2 data-cms-edit={editable("heading")}>{props.heading}</h2>
      </Show>
      <ul class="fern-tiles">
        <For each={props.collections ?? []}>
          {(collection) => (
            <li>
              <a class="fern-tile" href={collection.path}>
                <Show when={collection.hero}>{(hero) => <Image asset={hero()} ratio="3:2" sizes="(min-width: 1080px) 18rem, 50vw" />}</Show>
                <span>{collection.title}</span>
              </a>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
