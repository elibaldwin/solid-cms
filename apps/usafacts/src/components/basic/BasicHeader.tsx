import { editable } from "@cms/solid/edit";
import { Image, type ImageAsset } from "@cms/solid/image";
import { Show } from "solid-js";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

/** A topic page's header (HOME-1): its title in magenta, what the page covers, and its icon beside them, on grey. */
export default function BasicHeader(props: { title?: string; description?: string; image?: ImageAsset; id?: string; class?: string }) {
  return (
    <LayoutGrid as="header" id={props.id} class={["uf-basic-header", props.class]}>
      <div class="uf-basic-header-inner">
        <Show when={props.image}>
          <Image class="uf-basic-header-image" asset={props.image} alt="" sizes="(min-width: 48rem) 18.625rem, 11.6875rem" loading="eager" />
        </Show>
        <div class="uf-basic-header-text">
          <h1 class="uf-basic-header-title display-0" lang="en" data-cms-edit={editable("title")}>
            {props.title}
          </h1>
          <Show when={props.description?.trim()}>
            <p class="uf-basic-header-description body-lg" data-cms-edit={editable("description")}>
              {props.description}
            </p>
          </Show>
        </div>
      </div>
    </LayoutGrid>
  );
}
