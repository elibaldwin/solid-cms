import { editable } from "@cms/solid/edit";
import type { JSX } from "@solidjs/web";
import { publicHref } from "../../../shared/links";

/**
 * A row that links to a page or a file: its title and description beside its image (the block inside it), above the
 * text on a phone, with a hairline under it that darkens on hover. Clicks aren't tracked (QUIET-2).
 */
export default function LinkedTile(props: { title?: string; description?: string; url?: string; id?: string; class?: string; children?: JSX.Element }) {
  return (
    <a id={props.id} class={["uf-linked-tile", props.class]} href={publicHref(props.url || undefined)}>
      <div class="uf-linked-tile-text">
        <h2 class="uf-linked-tile-title display-3" data-cms-edit={editable("title")}>
          {props.title}
        </h2>
        <p class="uf-linked-tile-description body-lg" data-cms-edit={editable("description")}>
          {props.description}
        </p>
      </div>
      <div class="uf-linked-tile-media">{props.children}</div>
    </a>
  );
}
