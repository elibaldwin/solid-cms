import { editable } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { LayoutGrid } from "../../blocks/layout/layout-grid/LayoutGrid";

/** A landing page's header: its title large on the left, what the page holds on the right, and its blocks under that. */
export default function LandingHeader(props: { title?: string; description?: string; children?: JSX.Element; id?: string; class?: string }) {
  return (
    <LayoutGrid as="header" id={props.id} class={["uf-landing-header", props.class]}>
      <h1 class="uf-landing-header-title display-1" data-cms-edit={editable("title")}>
        {props.title}
      </h1>
      <div class="uf-landing-header-body">
        <Show when={props.description?.trim()}>
          <p class="uf-landing-header-description body-lg" data-cms-edit={editable("description")}>
            {props.description}
          </p>
        </Show>
        {props.children}
      </div>
    </LayoutGrid>
  );
}
